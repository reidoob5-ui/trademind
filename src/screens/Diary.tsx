import { FEELINGS } from "../../shared/checkin";
import { balanceOf } from "../../shared/management";
import { dayId, streak, type Day } from "../storage";

export default function Diary({ days, onErase, limited = false }: { days: Day[]; onErase: () => void; limited?: boolean }) {
  const broken = days.filter((d) => d.followedPlan === false);
  const counts = new Map<string, number>();
  for (const d of broken) counts.set(FEELINGS[d.feeling], (counts.get(FEELINGS[d.feeling]) ?? 0) + 1);
  const trigger = [...counts].sort((a, b) => b[1] - a[1])[0];

  return (
    <section className="panel">
      <div className="section-kicker">DIÁRIO</div>
      <h2>A tua disciplina</h2>
      {limited && <p className="notice">No plano Básico vês os últimos 7 dias. O resto continua guardado e volta quando passares ao Profissional.</p>}
      <div className="stats">
        <div><span>Dias seguidos no plano</span><b>{streak(days)}</b></div>
        <div><span>Sessões</span><b>{days.length}</b></div>
        <div><span>Fora do plano</span><b>{broken.length}</b></div>
      </div>
      {trigger && trigger[1] > 1 && <p className="notice">Padrão: em {trigger[1]} dias em que saíste do plano, tinhas começado «{trigger[0].toLowerCase()}». Fica atento.</p>}
      {days.length === 0 && <p className="helper">Ainda não há sessões. A primeira aparece aqui.</p>}
      {[...days].reverse().map((d) => {
        const diff = balanceOf(d.session) - d.session.rules.startingBalance;
        return (
          <article className="deeper" key={dayId(d)}>
            <h3>{d.date.split("-").reverse().join("/")}{d.imported ? " · importado do histórico" : (d.n ?? 1) > 1 ? ` · sessão ${d.n}` : ""} · {FEELINGS[d.feeling]}</h3>
            <p className="small">
              {d.session.entries.length} entradas · <span className={diff < 0 ? "neg" : "pos"}>{diff >= 0 ? "+" : ""}{diff.toFixed(2)} {d.session.rules.currency}</span> ·{" "}
              {d.followedPlan === null ? "sem revisão" : d.followedPlan ? "cumpriu o plano" : "saiu do plano"}
            </p>
            {d.note && <p className="small">{d.note}</p>}
          </article>
        );
      })}
      <button type="button" className="stop-button" onClick={() => window.confirm("Apagar o teu plano, check-ins e diário?") && onErase()}>Apagar todos os meus dados</button>
    </section>
  );
}
