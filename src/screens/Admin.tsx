import { useEffect, useMemo, useState } from "react";
import { PLANS, type PlanId } from "../../shared/plans";
import { api } from "../useAccess";
import { t, locale } from "../i18n";
import { tx } from "../../shared/t";

interface Pay { plan: string; amount: number; currency: string; status: string; created_at: string }
interface U { id: string; email: string; createdAt: string | null; lastSignIn: string | null; blocked: boolean; state: string; tier: PlanId | null; until: number | null; provider: string | null; aiToday: number; payments: Pay[] }

const STATE: Record<string, string> = { paid: tx("Pago"), expired: tx("Sem plano"), admin: tx("Admin"), open: tx("Aberto") };
const day = (iso: string | number | null) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" }) : "—");
const planName = (id: PlanId | null) => PLANS.find((p) => p.id === id)?.name ?? "—";

/** Painel de admin: só dados da conta. O diário, as emoções e o plano de trading nunca passam por aqui. */
export default function Admin() {
  const [users, setUsers] = useState<U[] | null>(null);
  const [enforcing, setEnforcing] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [plan, setPlan] = useState<PlanId>("professional");
  const [days, setDays] = useState(30);

  const load = async () => {
    const r = await api("/api/admin", { action: "list" });
    if (!r.ok) return setMessage(t("Não consegui carregar os utilizadores."));
    setUsers(r.json.users as U[]);
    setEnforcing(r.json.enforcing === true);
  };
  useEffect(() => { void load(); }, []);

  const shown = useMemo(() => (users ?? []).filter((u) => u.email.toLowerCase().includes(search.trim().toLowerCase())), [users, search]);
  const totals = useMemo(() => ({ all: users?.length ?? 0, paid: users?.filter((u) => u.state === "paid").length ?? 0, none: users?.filter((u) => u.state === "expired").length ?? 0 }), [users]);

  async function act(u: U, body: object, done: string, confirm?: string) {
    if (confirm && !window.confirm(confirm)) return;
    const r = await api("/api/admin", { userId: u.id, ...body });
    setMessage(r.ok ? done : t("Não consegui fazer isso. Tenta de novo."));
    if (r.ok) void load();
  }

  return (
    <section className="panel admin">
      <div className="section-kicker">ADMIN</div>
      <h2>{t("Utilizadores")}</h2>
      <p className="small">{t("{all} contas · {paid} com plano pago · {none} sem plano. Só vês dados da conta: o diário e as emoções de cada trader ficam privados.", { all: totals.all, paid: totals.paid, none: totals.none })}</p>
      {!enforcing && <p className="notice risk">{t("Os planos ainda não estão a ser aplicados: todos têm acesso a tudo. Para ligar, define {var} na Vercel.", { var: "\u0000" }).split("\u0000").flatMap((part, i) => (i === 0 ? [part] : [<b key="var">VITE_ENFORCE_PLANS=1</b>, part]))}</p>}
      <label className="field"><span>{t("Procurar por email")}</span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <div className="chips" role="group" aria-label={t("Plano a dar")}>
        {PLANS.map((p) => <button key={p.id} type="button" aria-pressed={plan === p.id} onClick={() => setPlan(p.id)}>{p.name}</button>)}
      </div>
      <label className="field"><span>{t("Dias a oferecer: {days}", { days })}</span><input type="range" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
      {message && <p className="notice" role="status">{message}</p>}
      {!users ? <p className="small">{t("A carregar…")}</p> : shown.map((u) => (
        <article key={u.id} className="admin-user">
          <h3>{u.email || t("(sem email)")}{u.blocked && <small> · {t("bloqueada")}</small>}</h3>
          <p className="small">{t(STATE[u.state] ?? u.state)}{u.tier ? ` · ${planName(u.tier)}` : ""}{u.until ? ` ${t("até {date}", { date: day(u.until) })}` : ""}{u.provider ? ` · ${t("via {provider}", { provider: u.provider })}` : ""}</p>
          <p className="small">{t("Criada em {created} · último acesso {last} · IA hoje: {ai}", { created: day(u.createdAt), last: day(u.lastSignIn), ai: u.aiToday })}</p>
          {u.payments.length > 0 && <p className="small">{t("Pagamentos: {list}", { list: u.payments.map((p) => t("{amount} {currency} ({status}, {date})", { amount: new Intl.NumberFormat(locale()).format(p.amount), currency: p.currency, status: p.status === "paid" ? t("pago") : p.status === "failed" ? t("falhou") : t("pendente"), date: day(p.created_at) })).join("; ") })}</p>}
          <div className="chips">
            <button type="button" onClick={() => act(u, { action: "grant", plan, days }, t("{days} dias de {plan} dados a {email}.", { days, plan: planName(plan), email: u.email }))}>{t("Dar {days} dias de {plan}", { days, plan: planName(plan) })}</button>
            {u.state === "paid" && <button type="button" onClick={() => act(u, { action: "revoke" }, t("Plano retirado."), t("Retirar o plano de {email}?", { email: u.email }))}>{t("Retirar plano")}</button>}
            {u.blocked
              ? <button type="button" onClick={() => act(u, { action: "unblock" }, t("Conta desbloqueada."))}>{t("Desbloquear")}</button>
              : <button type="button" onClick={() => act(u, { action: "block" }, t("Conta bloqueada."), t("Bloquear {email}? Deixa de conseguir entrar.", { email: u.email }))}>{t("Bloquear")}</button>}
          </div>
        </article>
      ))}
      <p className="fineprint">{t("Cada ação fica registada (quem, o quê, a quem, quando).")}</p>
    </section>
  );
}
