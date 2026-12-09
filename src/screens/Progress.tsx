import { FEELINGS } from "../../shared/checkin";
import { findPatterns, processStats, weeklyFocus } from "../../shared/patterns";
import { Composer } from "./Chat";
import { evolution, type BankEvent } from "../../shared/bank";
import { AREAS, VERDICTS, frequentAlerts, toCsv, weekly, type CheckLog } from "../../shared/report";
import type { Area } from "../../shared/types";
import { dateKey, type Day } from "../storage";

const shortDate = (d: string) => d.split("-").reverse().join("/");

export default function Progress({ checks, days, letter, onLetter, bank }: { checks: CheckLog[]; days: Day[]; bank: BankEvent[]; letter: string; onLetter: (t: string) => void }) {
  const patterns = findPatterns(days);
  const evo = evolution(days.filter((d) => !d.imported), bank);
  const lo = Math.min(...evo.points);
  const hi = Math.max(...evo.points);
  const xy = (v: number, i: number) => `${evo.points.length > 1 ? (i / (evo.points.length - 1)) * 300 : 150},${hi === lo ? 40 : 76 - ((v - lo) / (hi - lo)) * 72}`;
  const since = dateKey(new Date(Date.now() - 6 * 86_400_000));
  const weekDays = days.filter((d) => d.date >= since);
  const week = weekly(checks, days.filter((d) => !d.imported), since);
  const focus = weeklyFocus(weekDays);
  const process = processStats(weekDays);
  const recent = checks.slice(-14);
  const alerts = frequentAlerts(checks);

  function exportCsv() {
    const url = URL.createObjectURL(new Blob(["﻿" + toCsv(checks, days)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `trademind-${dateKey()}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="panel">
      <div className="section-kicker">RELATÓRIO DOS ÚLTIMOS 7 DIAS</div>
      <h2>A tua semana</h2>
      <div className="stats">
        <div><span>Check-ins</span><b>{week.checks}</b></div>
        <div><span>Vezes que ficaste de fora</span><b>{week.refused}</b></div>
        <div><span>Sessões no plano</span><b>{week.followed} / {week.sessions}</b></div>
        <div><span>Dias com stop loss</span><b>{week.stoppedByLoss}</b></div>
      </div>
      <p className="notice">
        {week.checks === 0
          ? "Ainda não há dados esta semana. Faz o primeiro check-in."
          : week.broke > 0
            ? `Saíste do plano ${week.broke} ${week.broke === 1 ? "vez" : "vezes"}. Sem culpa: escolhe uma regra para proteger na próxima semana.`
            : week.top
              ? `O que mais te pressionou: ${AREAS[week.top].toLowerCase()}. Cuida disso fora do gráfico.`
              : "Semana tranquila nas tuas respostas. Mantém a rotina."}
      </p>

      <h3>A tua banca</h3>
      {evo.points.length < 2 ? <p className="helper">A curva aparece depois da tua primeira sessão.</p> : (
        <>
          <svg viewBox="0 0 300 80" className="curve" role="img" aria-label="Banca ao longo das sessões"><polyline fill="none" stroke="#63dfbb" strokeWidth="2" points={evo.points.map(xy).join(" ")} /></svg>
          <div className="stats">
            <div><span>Resultado só de trading</span><b className={evo.trading < 0 ? "neg" : evo.trading > 0 ? "pos" : ""}>{evo.trading > 0 ? "+" : ""}{evo.trading}</b></div>
            <div><span>Maior queda</span><b>{evo.maxDropPct}%</b></div>
            <div><span>Dinheiro posto</span><b>{evo.added}</b></div>
            <div><span>Dinheiro tirado</span><b>{evo.removed}</b></div>
          </div>
        </>
      )}

      <h3>Revisão da semana</h3>
      {week.sessions === 0 && weekDays.length === 0 ? <p className="helper">Sem sessões esta semana. Quando houver, digo-te em que te concentrar.</p> : (
        <>
          <p className="small">Medimos o processo, não o lucro: {process.entries - process.overstakes} de {process.entries} entradas com o valor do plano.</p>
          {focus.length === 0
            ? <p className="notice">Semana limpa no que consigo medir. Mantém o que estás a fazer.</p>
            : focus.map((f) => <p key={f.title} className="notice"><b>{f.title}.</b> {f.action}</p>)}
        </>
      )}

      <h3>Radar de autossabotagem</h3>
      {patterns.length === 0 ? <p className="helper">Ainda estou a conhecer-te. Regista como te sentes em cada entrada; com 3 casos iguais já começo a mostrar padrões.</p> : (
        patterns.map((p) => <p key={p.text} className={p.kind === "risk" ? "notice risk" : "notice"}>{p.kind === "risk" ? "⚠️ " : "💪 "}{p.text}</p>)
      )}
      {patterns.length > 0 && <p className="small">São sinais a observar, não provas.</p>}

      <div className="no-print">
        <h3>Carta para o teu eu de um dia difícil</h3>
        <p className="small">Escreve ou fala agora, de cabeça fria. Mostro-te quando bateres o stop ou carregares no SOS.</p>
        {letter && <div className="letter"><p>{letter}</p><button type="button" className="link-button" onClick={() => onLetter("")}>Apagar carta</button></div>}
        <Composer onSend={(t) => onLetter(letter ? `${letter} ${t}` : t)} placeholder="Mano, quando estiveres mal lembra-te..." />
      </div>

      <h3>Evolução por área</h3>
      <p className="small">Últimos {recent.length} check-ins. Barra mais alta significa mais pressão.</p>
      {(Object.keys(AREAS) as Area[]).map((a) => (
        <div key={a}>
          <p className="small">{AREAS[a]}</p>
          <div className="bars" role="img" aria-label={`${AREAS[a]}: ${recent.map((c) => c.areas[a]).join(", ")}`}>
            {recent.map((c) => <i key={c.at} className={c.areas[a] >= 3 ? "high" : ""} style={{ height: `${(Math.min(c.areas[a], 6) / 6) * 100}%` }} />)}
          </div>
        </div>
      ))}

      <h3>Alertas mais frequentes</h3>
      {alerts.length === 0 ? <p className="helper">Nenhum alerta até agora.</p> : (
        <ul className="rules">{alerts.map(([a, n]) => <li key={a}>{AREAS[a]}: {n} {n === 1 ? "vez" : "vezes"}</li>)}</ul>
      )}

      <h3>Histórico de avaliações</h3>
      {checks.length === 0 ? <p className="helper">Sem avaliações ainda.</p> : (
        <table>
          <thead><tr><th>Data</th><th>Como estavas</th><th>Resultado</th></tr></thead>
          <tbody>
            {[...checks].reverse().map((c) => <tr key={c.at}><td>{shortDate(c.date)}</td><td>{FEELINGS[c.feeling]}</td><td>{VERDICTS[c.verdict]}</td></tr>)}
          </tbody>
        </table>
      )}

      <div className="no-print">
        <button type="button" className="primary-button" onClick={exportCsv}>Exportar CSV</button>
        <button type="button" className="link-button" onClick={() => window.print()}>Guardar relatório em PDF</button>
      </div>
    </section>
  );
}
