import { useState } from "react";
import type { Data } from "../storage";

export default function Account({ data, userId, offline, onChange }: { data: Data; userId?: string; offline: boolean; onChange: (patch: Partial<Data>) => void }) {
  const [name, setName] = useState(data.trustedContact?.name ?? "");
  const [consent, setConsent] = useState(!!data.trustedContact);
  const [error, setError] = useState("");

  function saveContact() {
    const clean = name.trim();
    if (!clean) return setError("Escreve o nome pelo qual reconheces essa pessoa.");
    if (!consent) return setError("Confirma primeiro que a pessoa aceitou receber este pedido de apoio.");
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

  return (
    <section className="panel">
      <div className="section-kicker">CONTA & DADOS</div>
      <h2>Os teus dados continuam contigo</h2>
      <p className="lead">
        {userId
          ? offline
            ? "A sincronização está temporariamente indisponível. As alterações ficam neste aparelho até a ligação voltar."
            : "A tua conta sincroniza o plano e o diário entre aparelhos."
          : "Sem conta, os dados ficam apenas neste aparelho e são retidos por 90 dias."}
      </p>
      <div className="deeper">
        <h3>Retenção do histórico</h3>
        <p className="small">O padrão é 90 dias. Se tens conta, podes escolher guardar o diário por até um ano; os registos antigos são apagados automaticamente.</p>
        <div className="chips">
          <button type="button" aria-pressed={data.historyDays === 90} onClick={() => onChange({ historyDays: 90, historyRetentionAt: Date.now() })}>90 dias</button>
          <button type="button" aria-pressed={!!userId && data.cloud && data.historyDays === 365} disabled={!userId || !data.cloud} onClick={() => onChange({ historyDays: 365, historyRetentionAt: Date.now() })}>1 ano</button>
        </div>
        {(!userId || !data.cloud) && <p className="small">A opção de um ano exige conta e sincronização ativada.</p>}
      </div>
      <div className="deeper">
        <h3>Pessoa de confiança</h3>
        <p className="small">Se a sessão fechar por um stop, podes pedir apoio. O TradeMind não envia nada sozinho: só abre a partilha quando tocares no botão, e tu escolhes o destinatário.</p>
        <label className="field">
          <span>Nome da pessoa</span>
          <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Como lhe chamas?" />
        </label>
        <label className="check-row">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          <span>Esta pessoa concordou em receber um pedido de apoio meu.</span>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="chips">
          <button type="button" onClick={saveContact}>Guardar pessoa de confiança</button>
          {data.trustedContact && <button type="button" onClick={clearContact}>Remover pessoa</button>}
        </div>
        {data.trustedContact && <p className="small" role="status">Pessoa guardada: {data.trustedContact.name}. O nome fica na tua conta; não guardamos telefone nem e-mail.</p>}
      </div>
    </section>
  );
}
