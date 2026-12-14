import { t, lang, locale } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { PLANS, type PlanId } from "../shared/plans";
import { supabase } from "./lib/supabase";
import { api } from "./useAccess";

/**
 * Pagamentos. Angola: Multicaixa Express, 30 dias de cada vez. Estrangeiros: cartão pelo Paddle (subscrição mensal).
 * O que o navegador faz aqui é só pedir: quem ativa o plano é o servidor, depois de o fornecedor confirmar.
 */
const env = import.meta.env as Record<string, string | undefined>;
const PADDLE = { token: env.VITE_PADDLE_CLIENT_TOKEN, env: env.VITE_PADDLE_ENV === "production" ? "production" : "sandbox", prices: { basic: env.VITE_PADDLE_PRICE_BASIC, professional: env.VITE_PADDLE_PRICE_PROFESSIONAL, premium: env.VITE_PADDLE_PRICE_PREMIUM } as Record<PlanId, string | undefined> };

interface Sub { plan: string; status: string; provider: string | null; current_period_end: string | null }
type Paddle = { Initialize: (o: { token: string; eventCallback?: (e: { name?: string }) => void }) => void; Environment: { set: (e: string) => void }; Checkout: { open: (o: unknown) => void } };

const call = (body: object) => api("/api/pay", body);

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }) : "");

export default function Checkout({ userId, email, onPaid }: { userId: string; email?: string; onPaid?: () => void }) {
  const [plan, setPlan] = useState<PlanId>("professional");
  const [sub, setSub] = useState<Sub | null>(null);
  const [phone, setPhone] = useState("");
  const [quote, setQuote] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval>>();
  const chosen = PLANS.find((p) => p.id === plan)!;
  // Multicaixa Express só abre quando a AppyPay estiver contratada: VITE_MULTICAIXA_READY=1.
  const multicaixaReady = (import.meta.env as Record<string, string | undefined>).VITE_MULTICAIXA_READY === "1";
  const cardReady = !!PADDLE.token && !!PADDLE.prices[plan];

  const load = async () => {
    const { data } = (await supabase?.from("subscriptions").select("plan,status,provider,current_period_end").eq("user_id", userId).maybeSingle()) ?? { data: null };
    setSub(data as Sub | null);
  };
  useEffect(() => { void load(); return () => clearInterval(timer.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setQuote(null);
    void call({ action: "quote", plan }).then((r) => setQuote(r.ok ? Number(r.json.amount) : null));
  }, [plan]);

  const active = sub && sub.status === "active" && sub.current_period_end && Date.parse(sub.current_period_end) > Date.now();

  async function multicaixa() {
    setBusy(true);
    setMessage("");
    const r = await call({ action: "start", plan, phone });
    const err = r.json.error;
    if (!r.ok && err !== "pending") {
      setBusy(false);
      setMessage(err === "phone" ? t("Escreve o teu número do Multicaixa Express: 9 dígitos, começando por 9.") : err === "not_configured" ? t("O pagamento por Multicaixa Express ainda não está aberto.") : err === "auth" ? t("Entra na tua conta para pagar.") : t("Não consegui criar o pedido. Tenta daqui a pouco."));
      return;
    }
    const id = String(r.json.paymentId);
    setMessage(t("Pedido enviado. Abre a app Multicaixa Express e aprova o pagamento nos próximos 90 segundos."));
    let tries = 0;
    clearInterval(timer.current);
    timer.current = setInterval(async () => {
      tries++;
      const s = await call({ action: "status", paymentId: id });
      const st = s.json.status;
      if (st === "paid") { clearInterval(timer.current); setBusy(false); setMessage(t("Pagamento recebido. O teu plano já está ativo por 30 dias.")); void load(); onPaid?.(); }
      else if (st === "failed") { clearInterval(timer.current); setBusy(false); setMessage(t("O pagamento não foi concluído. Não cobrámos nada. Podes tentar de novo.")); }
      else if (tries >= 45) { clearInterval(timer.current); setBusy(false); setMessage(t("Ainda não recebi a confirmação. Se aprovaste, o plano ativa-se assim que o banco confirmar; volta aqui daqui a pouco.")); }
    }, 3000);
  }

  async function crypto() {
    setBusy(true);
    setMessage("");
    const r = await api("/api/crypto", { plan });
    const url = typeof r.json.url === "string" ? r.json.url : "";
    if (!r.ok || !url) {
      setBusy(false);
      setMessage(r.json.error === "not_configured" ? t("O pagamento em cripto ainda não está aberto.") : r.json.error === "auth" ? t("Entra na tua conta para pagar.") : t("Não consegui criar a fatura. Tenta daqui a pouco."));
      return;
    }
    const tab = window.open(url, "_blank", "noopener");
    setMessage(tab ? t("Abri a fatura noutro separador. Escolhe a moeda, paga, e volta aqui: ativo o plano quando a rede confirmar (pode levar alguns minutos).") : t("Abre a fatura para pagar: {url}", { url }));
    const id = String(r.json.paymentId);
    let tries = 0;
    clearInterval(timer.current);
    timer.current = setInterval(async () => {
      tries++;
      const st = (await call({ action: "status", paymentId: id })).json.status;
      if (st === "paid") { clearInterval(timer.current); setBusy(false); setMessage(t("Pagamento confirmado. O teu plano já está ativo por 30 dias.")); void load(); onPaid?.(); }
      else if (st === "failed" || tries >= 120) { clearInterval(timer.current); setBusy(false); setMessage(st === "failed" ? t("A fatura expirou ou falhou. Podes criar outra.") : t("Ainda não recebi a confirmação. Se já pagaste, o plano ativa-se sozinho quando a rede confirmar; volta aqui daqui a pouco.")); }
    }, 5000);
  }

  async function card() {
    if (!PADDLE.token || !PADDLE.prices[plan]) return;
    setMessage("");
    const get = () => (window as unknown as { Paddle?: Paddle }).Paddle;
    if (!get()) {
      await new Promise<void>((ok, fail) => {
        const s = document.createElement("script");
        s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
        s.onload = () => ok();
        s.onerror = () => fail();
        document.head.appendChild(s);
      }).catch(() => setMessage(t("Não consegui abrir o pagamento por cartão. Tenta de novo.")));
      const loaded = get();
      if (!loaded) return;
      loaded.Environment.set(PADDLE.env);
      loaded.Initialize({ token: PADDLE.token, eventCallback: (e) => { if (e.name === "checkout.completed") { setMessage(t("Pagamento enviado. O plano ativa-se em instantes.")); setTimeout(() => void load(), 4000); } } });
    }
    get()?.Checkout.open({ items: [{ priceId: PADDLE.prices[plan], quantity: 1 }], customData: { user_id: userId }, customer: email ? { email } : undefined, settings: { displayMode: "overlay", locale: lang() === "pt" ? "pt" : lang() } });
  }

  return (
    <section className="panel checkout" aria-labelledby="checkout-title">
      <div className="section-kicker">{t("PAGAMENTO")}</div>
      <h2 id="checkout-title">{t("Ativar um plano")}</h2>
      {active ? <p className="notice">{t("O teu plano {plan} está ativo até {date}.", { plan: t(PLANS.find((p) => p.id === sub!.plan)?.name ?? sub!.plan), date: date(sub!.current_period_end) })}{sub!.provider === "appypay" ? " " + t("Pagaste por Multicaixa Express: não renova sozinho, paga outra vez antes desta data e os dias somam-se.") : ""}</p> : sub && sub.status !== "inactive" ? <p className="small">{t("A tua subscrição está em estado «{status}».", { status: sub.status })}</p> : null}
      <div className="chips" role="group" aria-label={t("Plano a pagar")}>
        {PLANS.map((p) => <button key={p.id} type="button" aria-pressed={plan === p.id} onClick={() => setPlan(p.id)}>{t(p.name)} · {p.priceUsd} $</button>)}
      </div>

      <h3>{t("Em Angola · Multicaixa Express")}</h3>
      {multicaixaReady ? (
        <>
          <p className="small">{t("Pagas {valor} por 30 dias do plano {plan}. Recebes o pedido na app Multicaixa Express e aprovas com o teu PIN. Não há renovação automática.", { valor: quote ? `${new Intl.NumberFormat(locale()).format(quote)} Kz` : t("em kwanzas"), plan: t(chosen.name) })}</p>
          <label className="field"><span>{t("O teu número do Multicaixa Express")}</span><input type="tel" inputMode="tel" autoComplete="tel" placeholder="9XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <button type="button" className="primary-button" disabled={busy || !phone} onClick={multicaixa}>{busy ? t("A aguardar a aprovação…") : t("Pagar com Multicaixa Express")}</button>
        </>
      ) : (
        <>
          <p className="small">{t("Estamos a preparar o pagamento por Multicaixa Express. Em breve poderás pagar em kwanzas pela app Multicaixa Express. Enquanto isso, podes pagar em cripto nesta página.")}</p>
          <button type="button" className="primary-button" disabled>{t("Multicaixa Express: em breve")}</button>
        </>
      )}

      <h3>{t("Fora de Angola · cartão")}</h3>
      <p className="small">{chosen.priceUsd} $ {t("por mês, subscrição que podes cancelar quando quiseres. O pagamento e os impostos são tratados pelo Paddle.")}</p>
      <button type="button" className="primary-button" disabled={!cardReady} onClick={card}>{cardReady ? t("Pagar com cartão") : t("Cartão: em breve")}</button>

      <h3>{t("Criptomoedas")}</h3>
      <p className="small">{t("{preco} $ por 30 dias do plano {plan}, em USDT, USDC, Bitcoin e outras, pela página segura do NOWPayments. Pagamento único, sem renovação automática. Paga o valor exato: se pagares a menos, o plano não ativa.", { preco: chosen.priceUsd, plan: t(chosen.name) })}</p>
      <button type="button" className="primary-button" disabled={busy} onClick={crypto}>{t("Pagar com cripto")}</button>

      {message && <p className="notice" role="status">{message}</p>}
      <p className="fineprint">{t("Ao pagar, aceitas os")} <a href="#/termos" target="_blank" rel="noopener noreferrer">{t("Termos de Uso")}</a> {t("e a")} <a href="#/privacidade" target="_blank" rel="noopener noreferrer">{t("Política de Privacidade")}</a>. {t("Reembolsos e cancelamento estão nos Termos.")}</p>
      <p className="fineprint">{t("Nunca escrevas o número do teu cartão aqui: o pagamento por cartão abre numa janela segura do Paddle. O TradeMind não é broker, não dá sinais e não promete lucro; pagas pelo acompanhamento e pelas ferramentas.")}</p>
    </section>
  );
}
