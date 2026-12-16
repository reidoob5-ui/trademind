import { useState } from "react";
import { t } from "../i18n";
import { MODES, maxRiskOf, modeOf } from "../../shared/modes";
import { label, toIcs, windowsErrors } from "../../shared/schedule";
import type { Profile, TimeWindow } from "../../shared/types";
import { summary } from "../../shared/setup";

const canNotify = typeof Notification !== "undefined";

export default function Plan({ profile, editable, locked, onChange, onRedo }: { profile: Profile; editable: boolean; locked: boolean; onChange: (patch: Partial<Profile>) => void; onRedo: () => void }) {
  const windows = profile.windows ?? [];
  const canEdit = editable && !locked;
  const [start, setStart] = useState("14:00");
  const [end, setEnd] = useState("16:00");
  const [error, setError] = useState("");
  const [permission, setPermission] = useState(canNotify ? Notification.permission : "denied");

  function add() {
    if (!canEdit) return;
    const next = [...windows, { start, end }];
    const errors = windowsErrors(next);
    setError(errors[0] ?? "");
    if (!errors.length) onChange({ windows: next.sort((a, b) => a.start.localeCompare(b.start)) });
  }

  async function toggleRemind() {
    if (!canEdit) return;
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
      <div className="section-kicker">{t("O TEU PLANO")}</div>
      <h2>{t("As regras que combinaste")}</h2>
      <p className="lead">{summary(profile)}</p>
      <ul className="rules">{profile.setupRules.map((r) => <li key={r}>{r}</li>)}</ul>
      <p className="small">{t("Define o plano no primeiro dia. Depois, as regras ficam permanentes para te proteger de decisões tomadas no calor do momento.")}</p>
      {!editable ? <p className="notice">{t("O primeiro dia do plano terminou. As regras estão bloqueadas permanentemente.")}</p> : locked ? <p className="notice">{t("Hoje bateste o stop. Não mudes as regras para contornar o limite; podes concluir a configuração até ao fim do primeiro dia.")}</p> : (
        <>
          {!windows.length && <p className="notice risk">{t("Define pelo menos um horário antes de operar. A negociação fica bloqueada até teres uma janela válida.")}</p>}
          <button type="button" className="primary-button" onClick={onRedo}>{t("Mudar a conversar")}</button>
        </>
      )}

      <h3>{t("Modo")}</h3>
      <p className="small">{t("O modo determina os alertas e o limite de risco. Limite atual: {pct}% da banca por entrada.", { pct: maxRiskOf(profile) })}</p>
      <div className="chips">
        {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => (
          <button type="button" key={m} aria-pressed={modeOf(profile) === m} disabled={!canEdit} onClick={() => profile.riskPct > MODES[m].maxRiskPct ? setError(t("Para {mode} o risco máximo é {pct}%. Refaz o plano a conversar para ajustar a entrada.", { mode: t(MODES[m].label), pct: MODES[m].maxRiskPct })) : (setError(""), onChange({ mode: m }))}>{t(MODES[m].label)}</button>
        ))}
      </div>

      <h3>{t("Horários e lembretes")}</h3>
      <p className="small">{canEdit ? t("Os horários definidos aqui são obrigatórios para abrir e usar sessões.") : t("Horários e regras bloqueados.")}</p>
      <div className="chips">
        {windows.map((w: TimeWindow) => <button type="button" key={w.start} disabled={!canEdit} onClick={() => onChange({ windows: windows.filter((x) => x !== w) })} aria-label={t("Tirar {horario}", { horario: label(w) })}>{label(w)}{canEdit ? " ✕" : ""}</button>)}
        {windows.length === 0 && <span className="small">{t("Ainda não guardaste nenhum horário.")}</span>}
      </div>
      {canEdit && windows.length < 4 && (
        <div className="time-row">
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label={t("Início")} />
          <span>{t("às")}</span>
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label={t("Fim")} />
          <button type="button" className="primary-button" onClick={add}>{t("Adicionar horário")}</button>
        </div>
      )}
      {canEdit && windows.length < 4 && <p className="notice">{t("Escolhe as horas e toca em «Adicionar horário»: só fica guardado depois disso e aparece na lista acima.")}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <p className="small">{t("Sessões por dia, no máximo:")}</p>
      <div className="chips">
        {[1, 2, 3, 4, 5, 6].map((n) => <button type="button" key={n} aria-pressed={(profile.sessionsPerDay ?? 1) === n} disabled={!canEdit} onClick={() => onChange({ sessionsPerDay: n })}>{n}</button>)}
      </div>
      <p className="small">{t("Lembrete 10 minutos antes de cada horário e novo check-in em cada sessão.")}</p>
      <div className="chips">
        <button type="button" aria-pressed={!!profile.remind} disabled={!canEdit} onClick={toggleRemind}>{profile.remind ? t("Lembretes ligados") : t("Ligar lembretes")}</button>
        {windows.length > 0 && <button type="button" onClick={download}>{t("Pôr no calendário (.ics)")}</button>}
      </div>
      <p className="small">
        {profile.remind && permission === "granted" ? `${t("Avisos do aparelho ligados.")} ` : profile.remind && permission !== "granted" ? `${t("O aparelho não deixou mostrar avisos: vais ver o aviso dentro do site.")} ` : ""}
        {t("Os avisos só chegam com o site aberto. Para te avisar com o site fechado, põe os horários no calendário do telemóvel.")}
      </p>
    </section>
  );
}
