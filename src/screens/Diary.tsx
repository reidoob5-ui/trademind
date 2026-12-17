import { FEELINGS } from "../../shared/checkin";
import { t } from "../i18n";
import { balanceOf } from "../../shared/management";
import { dayId, streak, type Day } from "../storage";

export default function Diary({ days, onErase, limited = false }: { days: Day[]; onErase: () => void; limited?: boolean }) {
  const broken = days.filter((d) => d.followedPlan === false);
  const counts = new Map<string, number>();
  for (const d of broken) counts.set(FEELINGS[d.feeling], (counts.get(FEELINGS[d.feeling]) ?? 0) + 1);
  const trigger = [...counts].sort((a, b) => b[1] - a[1])[0];

  return (
    <section className="panel">
      <div className="section-kicker">{t("DIÁRIO")}</div>
      <h2>{t("A tua disciplina")}</h2>
      {limited && <p className="notice">{t("No plano Básico vês os últimos 7 dias. O resto continua guardado e volta quando passares ao Profissional.")}</p>}
      <div className="stats">
        <div><span>{t("Dias seguidos no plano")}</span><b>{streak(days)}</b></div>
        <div><span>{t("Sessões")}</span><b>{days.length}</b></div>
        <div><span>{t("Fora do plano")}</span><b>{broken.length}</b></div>
      </div>
      {trigger && trigger[1] > 1 && <p className="notice">{t("Padrão: em {n} dias em que saíste do plano, tinhas começado «{feeling}». Fica atento.", { n: trigger[1], feeling: t(trigger[0]).toLowerCase() })}</p>}
      {days.length === 0 && <p className="helper">{t("Ainda não há sessões. A primeira aparece aqui.")}</p>}
      {[...days].reverse().map((d) => {
        const diff = balanceOf(d.session) - d.session.rules.startingBalance;
        return (
          <article className="deeper" key={dayId(d)}>
            <h3>{d.date.split("-").reverse().join("/")}{d.imported ? ` · ${t("importado do histórico")}` : (d.n ?? 1) > 1 ? ` · ${t("sessão {n}", { n: d.n ?? 1 })}` : ""} · {t(FEELINGS[d.feeling])}</h3>
            <p className="small">
              {t("{n} entradas", { n: d.session.entries.length })} · <span className={diff < 0 ? "neg" : "pos"}>{diff >= 0 ? "+" : ""}{diff.toFixed(2)} {d.session.rules.currency}</span> ·{" "}
              {d.followedPlan === null ? t("sem revisão") : d.followedPlan ? t("cumpriu o plano") : t("saiu do plano")}
            </p>
            {d.note && <p className="small">{d.note}</p>}
          </article>
        );
      })}
      <button type="button" className="stop-button" onClick={() => window.confirm(t("Apagar o teu plano, check-ins e diário?")) && onErase()}>{t("Apagar todos os meus dados")}</button>
    </section>
  );
}
