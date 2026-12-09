import { useState } from "react";
import { MODES, maxRiskOf, modeOf } from "../../shared/modes";
import { label, toIcs, windowsErrors } from "../../shared/schedule";
import type { Profile, TimeWindow } from "../../shared/types";
import { summary } from "../flows/setup";

const canNotify = typeof Notification !== "undefined";

export default function Plan({ profile, locked, onChange, onRedo }: { profile: Profile; locked: boolean; onChange: (patch: Partial<Profile>) => void; onRedo: () => void }) {
  const windows = profile.windows ?? [];
  const [start, setStart] = useState("14:00");
  const [end, setEnd] = useState("16:00");
  const [error, setError] = useState("");
  const [permission, setPermission] = useState(canNotify ? Notification.permission : "denied");

  function add() {
    const next = [...windows, { start, end }];
    const errors = windowsErrors(next);
    setError(errors[0] ?? "");
    if (!errors.length) onChange({ windows: next.sort((a, b) => a.start.localeCompare(b.start)) });
  }

  async function toggleRemind() {
    if (!profile.remind && canNotify && Notification.permission === "default") setPermission(await Notification.requestPermission());
    onChange({ remind: !profile.remind });
  }

  function download() {
    const url = URL.createObjectURL(new Blob([toIcs(windows, 10)], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "trademind-horarios.ics";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="panel">
      <div className="section-kicker">O TEU PLANO</div>
      <h2>As regras que combinaste</h2>
      <p className="lead">{summary(profile)}</p>
      <ul className="rules">{profile.setupRules.map((r) => <li key={r}>{r}</li>)}</ul>
      <p className="small">Este é o plano com que vais operar sempre. Mudá-lo é para evoluir, não para fugir de um mau dia.</p>
      {locked ? <p className="notice">Hoje bateste o stop, por isso não se mexe no plano: é a emoção do momento a falar. Amanhã, de cabeça fria, podes mudá-lo.</p> : <button type="button" className="primary-button" onClick={onRedo}>Mudar a conversar</button>}

      <h3>Modo</h3>
      <p className="small">Muda os alertas e o limite de risco. Vale a partir da próxima sessão. Limite atual: {maxRiskOf(profile)}% da banca por entrada.</p>
      <div className="chips">
        {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => (
          <button type="button" key={m} aria-pressed={modeOf(profile) === m} onClick={() => profile.riskPct > MODES[m].maxRiskPct ? setError(`Para ${MODES[m].label} o risco máximo é ${MODES[m].maxRiskPct}%. Refaz o plano a conversar para ajustar a entrada.`) : (setError(""), onChange({ mode: m }))}>{MODES[m].label}</button>
        ))}
      </div>

      <h3>Horários e lembretes</h3>
      <p className="small">Mudanças aqui valem a partir da próxima sessão.</p>
      <div className="chips">
        {windows.map((w: TimeWindow) => <button type="button" key={w.start} onClick={() => onChange({ windows: windows.filter((x) => x !== w) })} aria-label={`Tirar ${label(w)}`}>{label(w)} ✕</button>)}
        {windows.length === 0 && <span className="small">Sem horário fixo.</span>}
      </div>
      {windows.length < 4 && (
        <div className="time-row">
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Início" />
          <span>às</span>
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="Fim" />
          <button type="button" className="nav-button" onClick={add}>Adicionar</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <p className="small">Sessões por dia, no máximo:</p>
      <div className="chips">
        {[1, 2, 3, 4, 5, 6].map((n) => <button type="button" key={n} aria-pressed={(profile.sessionsPerDay ?? 1) === n} onClick={() => onChange({ sessionsPerDay: n })}>{n}</button>)}
      </div>
      <p className="small">Lembrete 10 minutos antes de cada horário e novo check-in em cada sessão.</p>
      <div className="chips">
        <button type="button" aria-pressed={!!profile.remind} onClick={toggleRemind}>{profile.remind ? "Lembretes ligados" : "Ligar lembretes"}</button>
        {windows.length > 0 && <button type="button" onClick={download}>Pôr no calendário (.ics)</button>}
      </div>
      <p className="small">
        {profile.remind && permission === "granted" ? "Avisos do aparelho ligados. " : profile.remind && permission !== "granted" ? "O aparelho não deixou mostrar avisos: vais ver o aviso dentro do site. " : ""}
        Os avisos só chegam com o site aberto. Para te avisar com o site fechado, põe os horários no calendário do telemóvel.
      </p>
    </section>
  );
}
