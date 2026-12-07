import { useEffect, useState } from "react";
import { balanceOf, countOf, nextStake, record } from "../../shared/management";
import { CLOSING } from "../../shared/messages";
import type { Outcome } from "../../shared/types";
import type { Day } from "../storage";

const COOLDOWN_MS = 120_000;
const NAMES: Record<Outcome, string> = { win: "Win", loss: "Loss", draw: "Empate" };

export default function SessionScreen({ day, onChange }: { day: Day; onChange: (d: Day) => void }) {
  const { session } = day;
  const [now, setNow] = useState(Date.now());
  const [pending, setPending] = useState<Outcome | null>(null);
  const wait = Math.max(0, Math.ceil((day.cooldownUntil - now) / 1000));

  useEffect(() => {
    if (day.cooldownUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [day.cooldownUntil]);

  const money = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: session.rules.currency }).format(n);
  const result = balanceOf(session) - session.rules.startingBalance;

  function confirm(outcome: Outcome) {
    const next = record(session, outcome);
    setPending(null);
    setNow(Date.now());
    onChange({ ...day, session: next, entryOpen: false, cooldownUntil: outcome === "loss" && !next.ended ? Date.now() + COOLDOWN_MS : 0 });
  }

  const sheet = (
    <>
      <div className="stats">
        <div><span>Banca</span><b>{money(balanceOf(session))}</b></div>
        <div><span>Resultado</span><b className={result < 0 ? "neg" : result > 0 ? "pos" : ""}>{result > 0 ? "+" : ""}{money(result)}</b></div>
        <div><span>Wins</span><b>{countOf(session, "win")} / {session.rules.stopWins}</b></div>
        <div><span>Losses</span><b>{countOf(session, "loss")} / {session.rules.stopLosses}</b></div>
      </div>
      {session.entries.length > 0 && (
        <table>
          <thead><tr><th>#</th><th>Entrada</th><th>Resultado</th><th>Banca</th></tr></thead>
          <tbody>
            {session.entries.map((e, i) => (
              <tr key={i}><td>{i + 1}</td><td>{money(e.stake)}</td><td className={e.pnl < 0 ? "neg" : e.pnl > 0 ? "pos" : ""}>{NAMES[e.outcome]}</td><td>{money(e.balance)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );

  if (session.ended) {
    const closing = CLOSING[session.ended];
    return (
      <section className="panel">
        <div className="section-kicker">SESSÃO FECHADA</div>
        <h2>{closing.title}</h2>
        <p className="lead">{closing.messages[Number(day.date.slice(-2)) % closing.messages.length]}</p>
        {sheet}
        <fieldset className="question">
          <legend>Todas as entradas respeitaram o teu setup?</legend>
          <div className="chips">
            <button type="button" aria-pressed={day.followedPlan === true} onClick={() => onChange({ ...day, followedPlan: true })}>Sim</button>
            <button type="button" aria-pressed={day.followedPlan === false} onClick={() => onChange({ ...day, followedPlan: false })}>Não</button>
          </div>
        </fieldset>
        <label className="field">
          <span>O que aprendeste hoje? Escreve como se falasses com um irmão.</span>
          <textarea rows={3} value={day.note} onChange={(e) => onChange({ ...day, note: e.target.value })} />
        </label>
        <p className="notice">Uma nova sessão só abre amanhã.</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="section-kicker">SESSÃO ABERTA · {session.rules.stopWins}x{session.rules.stopLosses}</div>
      {wait > 0 ? (
        <div className="breathe" role="status">
          <h2>Respira antes da próxima.</h2>
          <p className="lead">Inspira 4 segundos, solta em 6. Tira a mão do rato. O mercado não vai a lado nenhum.</p>
          <div className="stake">{Math.floor(wait / 60)}:{String(wait % 60).padStart(2, "0")}</div>
        </div>
      ) : (
        <>
          <h2>{day.entryOpen ? "Entrada em curso" : "Próxima entrada"}</h2>
          <div className="stake">{money(nextStake(session))}</div>
          {!day.entryOpen ? (
            <>
              <ul className="rules">{session.rules.setupRules.map((r) => <li key={r}>{r}</li>)}</ul>
              <button type="button" className="primary-button" onClick={() => onChange({ ...day, entryOpen: true })}>Todas as regras estão cumpridas, vou entrar</button>
            </>
          ) : pending ? (
            <>
              <button type="button" className="primary-button" onClick={() => confirm(pending)}>Confirmar {NAMES[pending]}</button>
              <button type="button" className="link-button" onClick={() => setPending(null)}>Enganei-me</button>
            </>
          ) : (
            <div className="outcomes">
              <button type="button" className="win" onClick={() => setPending("win")}>Win</button>
              <button type="button" className="loss" onClick={() => setPending("loss")}>Loss</button>
              <button type="button" onClick={() => setPending("draw")}>Empate</button>
            </div>
          )}
        </>
      )}
      {sheet}
      {!day.entryOpen && (
        <button type="button" className="stop-button" onClick={() => onChange({ ...day, session: { ...session, ended: "stopped_by_trader" }, cooldownUntil: 0 })}>Vou parar por hoje</button>
      )}
    </section>
  );
}
