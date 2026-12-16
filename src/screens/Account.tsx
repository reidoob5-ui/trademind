import LangPicker from "../i18n/LangPicker";
import { t } from "../i18n";
import { useState } from "react";
import type { Data } from "../storage";
import { api } from "../useAccess";
import { LegalLinks } from "./Legal";

export default function Account({ data, userId, offline, onChange, onErase, onDeleted }: { data: Data; userId?: string; offline: boolean; onChange: (patch: Partial<Data>) => void; onErase?: () => void; onDeleted?: () => void | Promise<void> }) {
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState("");
  const [name, setName] = useState(data.trustedContact?.name ?? "");
  const [consent, setConsent] = useState(!!data.trustedContact);
  const [error, setError] = useState("");

  function saveContact() {
    const clean = name.trim();
    if (!clean) return setError(t("Escreve o nome pelo qual reconheces essa pessoa."));
    if (!consent) return setError(t("Confirma primeiro que a pessoa aceitou receber este pedido de apoio."));
    const at = Date.now();
    onChange({ trustedContact: { name: clean, consentedAt: at }, trustedContactAt: at });
    setName(clean);
    setError("");
  }

  function clearContact() {
    const at = Date.now();
    onChange({ trustedContact: null, trustedContactAt: at });
    setName("");
    setConsent(false);
    setError("");
  }

  /** Direito de acesso e portabilidade: tudo o que a app guarda desta pessoa, num ficheiro. */
  function download() {
    const blob = new Blob([JSON.stringify({ exportadoEm: new Date().toISOString(), dados: data }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trademind-os-meus-dados.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function deleteAccount() {
    setDeleting(true);
    setStatus("");
    const r = await api("/api/account", { action: "delete", confirm: "APAGAR" });
    setDeleting(false);
    if (r.ok) return void (await onDeleted?.());
    setStatus(
      r.json.error === "cancel_first" ? t("Tens uma subscrição de cartão ativa. Cancela-a primeiro, pelo link de gestão que o Paddle enviou no recibo, para não continuares a ser cobrado. Depois volta aqui.")
      : r.status === 0 ? t("Sem ligação. Tenta de novo.")
      : t("Não consegui eliminar a conta agora. Tenta de novo ou escreve-nos."),
    );
  }

  return (
    <section className="panel">
      <div className="section-kicker">{t("CONTA & DADOS")}</div>
      <div style={{ marginBottom: 10 }}><LangPicker /></div>
      <h2>{t("Os teus dados continuam contigo")}</h2>
      <p className="lead">
        {userId
          ? offline
            ? t("A sincronização está temporariamente indisponível. As alterações ficam neste aparelho até a ligação voltar.")
            : t("A tua conta sincroniza o plano e o diário entre aparelhos.")
          : t("Sem conta, os dados ficam apenas neste aparelho e são retidos por 90 dias.")}
      </p>
      <div className="deeper">
        <h3>{t("Retenção do histórico")}</h3>
        <p className="small">{t("O padrão é 90 dias. Se tens conta, podes escolher guardar o diário por até um ano; os registos antigos são apagados automaticamente.")}</p>
        <div className="chips">
          <button type="button" aria-pressed={data.historyDays === 90} onClick={() => onChange({ historyDays: 90, historyRetentionAt: Date.now() })}>{t("90 dias")}</button>
          <button type="button" aria-pressed={!!userId && data.cloud && data.historyDays === 365} disabled={!userId || !data.cloud} onClick={() => onChange({ historyDays: 365, historyRetentionAt: Date.now() })}>{t("1 ano")}</button>
        </div>
        {(!userId || !data.cloud) && <p className="small">{t("A opção de um ano exige conta e sincronização ativada.")}</p>}
      </div>
      <div className="deeper">
        <h3>{t("Pessoa de confiança")}</h3>
        <p className="small">{t("Se a sessão fechar por um stop, podes pedir apoio. O TradeMind não envia nada sozinho: só abre a partilha quando tocares no botão, e tu escolhes o destinatário.")}</p>
        <label className="field">
          <span>{t("Nome da pessoa")}</span>
          <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder={t("Como lhe chamas?")} />
        </label>
        <label className="check-row">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          <span>{t("Esta pessoa concordou em receber um pedido de apoio meu.")}</span>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="chips">
          <button type="button" onClick={saveContact}>{t("Guardar pessoa de confiança")}</button>
          {data.trustedContact && <button type="button" onClick={clearContact}>{t("Remover pessoa")}</button>}
        </div>
        {data.trustedContact && <p className="small" role="status">{t("Pessoa guardada: {name}. O nome fica na tua conta; não guardamos telefone nem e-mail.", { name: data.trustedContact.name })}</p>}
      </div>
      {userId && (
        <div className="deeper">
          <h3>{t("IA nas conversas")}</h3>
          <p className="small">{data.ai ? t("Ligada: o texto das conversas e os prints que importares passam por um serviço de IA para gerar a resposta.") : t("Desligada: nada do que escreves passa pela IA. O plano e o check-in seguem o modo guiado.")} {t("Ao ligar, aceitas isso, como explica a Política de Privacidade.")}</p>
          <div className="chips">
            <button type="button" aria-pressed={data.ai} onClick={() => onChange({ ai: true, profileAt: Date.now() })}>{t("Ligada")}</button>
            <button type="button" aria-pressed={!data.ai} onClick={() => onChange({ ai: false, profileAt: Date.now() })}>{t("Desligada")}</button>
          </div>
        </div>
      )}
      <div className="deeper">
        <h3>{t("Os teus dados")}</h3>
        <p className="small">{t("Podes levar tudo contigo ou apagar. Apagar remove o plano, os check-ins, o diário e a carta, neste aparelho e na conta.")}</p>
        <div className="chips">
          <button type="button" onClick={download}>{t("Descarregar os meus dados")}</button>
          {onErase && <button type="button" onClick={() => window.confirm(t("Apagar o teu plano, check-ins e diário?")) && onErase()}>{t("Apagar todos os meus dados")}</button>}
        </div>
      </div>
      <div className="deeper">
        <h3>{t("Privacidade e termos")}</h3>
        <p className="small">{t("O que guardamos, para quê, com quem partilhamos e os teus direitos, incluindo o que acontece às emoções e às pessoas de que falas.")}</p>
        <LegalLinks />
      </div>
      {userId && (
        <div className="deeper">
          <h3>{t("Eliminar a minha conta")}</h3>
          <p className="small">{t("Apaga a conta e tudo o que está ligado a ela, incluindo o plano pago que ainda tenhas (sem reembolso dos dias que restam). Não se desfaz.")}</p>
          <label className="field">
            <span>{t("Para confirmar, escreve {word}", { word: "APAGAR" })}</span>
            <input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} autoComplete="off" />
          </label>
          <div className="chips">
            <button type="button" disabled={confirmText !== "APAGAR" || deleting} onClick={() => void deleteAccount()}>{deleting ? t("A eliminar…") : t("Eliminar a minha conta")}</button>
          </div>
          {status && <p className="error" role="status">{status}</p>}
        </div>
      )}
    </section>
  );
}
