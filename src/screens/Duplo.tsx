import { useMemo, useState } from "react";
import { t } from "../i18n";
import { tx } from "../../shared/t";
import { soundsHopeless } from "../../shared/mood";
import { adherence, bulletin, fromHereRaising, habitsOf, measure, monthDuplo, nightDuplo, shrinking, wilson, without, MIN_AFTER_LOSS, MIN_STOPS, type Habits, type Measured, type Rate } from "../../shared/duplo";
import { MODES, modeOf } from "../../shared/modes";
import { BINARY_PAYOUT, NIGHTS, fromHere, observed, summarize, type Summary } from "../../shared/night";
import type { Session } from "../../shared/management";
import type { Profile, TradeMode } from "../../shared/types";
import type { Day } from "../storage";
import { Counts, Sky, pct, rich, share, useLights } from "./Sky";

export type Sees = "plan" | "duplo" | "both";

const span = (r: Rate) => t("{lo}% a {hi}%", { lo: Math.round(r.lo * 100), hi: Math.round(r.hi * 100) });
const whole = (p: number) => `${Math.round(p * 100)}%`;
const times = (n: number) => (n === 1 ? t("1 vez") : t("{n} vezes", { n }));

/** Os hábitos medidos no diário (sessões da app e prints importados). */
export const useMeasured = (days: Day[], mode?: TradeMode): Measured => useMemo(() => measure(days, mode), [days, mode]);

/** O selector «Plano, Duplo, Os dois». */
export function SkySelector({ value, onChange }: { value: Sees; onChange: (v: Sees) => void }) {
  return (
    <div className="chips" role="group" aria-label={t("Que céu ver")}>
      {([["plan", tx("Plano")], ["duplo", tx("Duplo")], ["both", tx("Os dois")]] as const).map(([k, label]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{t(label)}</button>
      ))}
    </div>
  );
}

const sentence = (m: Measured, h: Habits): string[] => {
  const out: string[] = [];
  if (h.personal.over) out.push(t("Depois de um loss, usaste mais do que o plano em {k} de {n} vezes ({p}, margem {span}), em média {ratio} vezes o valor do plano.", { k: m.over.k, n: m.over.n, p: whole(m.over.p), span: span(m.over), ratio: String(Math.round(h.ratio * 10) / 10).replace(".", ",") }));
  else out.push(t("Ainda só tenho {times} depois de um loss no teu diário e preciso de {min} para separar o teu hábito da sorte.", { times: times(m.over.n), min: MIN_AFTER_LOSS }));
  if (h.personal.stop) out.push(t("Quando o stop loss mandou parar, continuaste em {k} de {n} sessões ({p}, margem {span}).", { k: m.stop.k, n: m.stop.n, p: whole(m.stop.p), span: span(m.stop) }));
  else out.push(t("Ainda só tenho {times} em que o stop loss mandou parar e preciso de {min}.", { times: times(m.stop.n), min: MIN_STOPS }));
  return out;
};

/**
 * O segundo céu: a mesma Noite 1001, com as mesmas sortes, mas com os hábitos do diário.
 * Só percentagens: nunca mostra valores de entrada (guardrail 11). Hábitos que o trader corrige valem mais do que os medidos.
 */
export function DuploSky({ profile, rules, rate, view, plan, days, showPlanSummary }: { profile: Profile; rules: Profile | null; rate: number; view: "night" | "month"; plan: Summary | null; days: Day[]; showPlanSummary: boolean }) {
  const mode = modeOf(profile);
  const m = useMeasured(days, mode);
  const [fixed, setFixed] = useState<{ over?: number; stop?: number }>({});
  const [drop, setDrop] = useState(0);
  const h = useMemo(() => habitsOf(m, fixed), [m, fixed]);
  const generic = !h.personal.over && !h.personal.stop && fixed.over === undefined && fixed.stop === undefined;
  const make = (x: Habits) => (rules ? (i: number) => (view === "month" ? monthDuplo(rules, rate, i, x, m, drop) : nightDuplo(rules, rate, false, i, x, m, drop)) : null);
  const full = useMemo(() => make(h), [rules, rate, view, h, m, drop]); // eslint-disable-line react-hooks/exhaustive-deps
  const noOver = useMemo(() => make(without(h, "over")), [rules, rate, view, h, m, drop]); // eslint-disable-line react-hooks/exhaustive-deps
  const noStop = useMemo(() => make(without(h, "stop")), [rules, rate, view, h, m, drop]); // eslint-disable-line react-hooks/exhaustive-deps
  const sky = useLights(full);
  const a = useLights(noOver);
  const b = useLights(noStop);
  const s = sky.ready ? summarize(sky.lights) : null;
  const sa = a.ready ? summarize(a.lights) : null;
  const sb = b.ready ? summarize(b.lights) : null;
  const hist = useMemo(() => observed(days, modeOf(profile)), [days, profile]);
  const margin = hist.total ? wilson(hist.wins, hist.total) : null;
  const heaviest = sa && sb && s ? (sa.broke !== sb.broke ? (sa.broke < sb.broke ? "over" : "stop") : sa.median <= sb.median ? "over" : "stop") : null;
  const measuredDays = days.filter((d) => modeOf(d.session.rules) === mode && d.session.entries.some((e) => e.outcome !== "draw"));
  const dates = measuredDays.map((d) => d.date).sort();
  const period = dates.length ? `${dates[0].split("-").reverse().join("/")}–${dates[dates.length - 1].split("-").reverse().join("/")}` : t("sem operações registadas");

  return (
    <div className="duplo">
      <div className="section-kicker">{t("O DUPLO")}</div>
      <h3>{t("O céu de quem age como o teu diário mostra")}</h3>
      {generic ? (
        <p className="notice risk">{rich("Este é um Duplo <b>genérico</b>, não és tu: ainda preciso de {loss} sequências depois de loss e {stops} stops observados para medir os dois hábitos separadamente.", { loss: MIN_AFTER_LOSS, stops: MIN_STOPS })}</p>
      ) : (
        <p className="small">{t("Este Duplo usa o que aprendi do teu diário ({period}). Podes corrigir tudo abaixo.", { period })}</p>
      )}
      <Sky lights={sky.lights} own="waiting" label={s ? (view === "month" ? t("Mil meses do Duplo: {up} a ganhar, {broke} com a banca quebrada.", { up: share(s.up, s.total), broke: share(s.broke, s.total) }) : t("Mil noites do Duplo: {up} a ganhar, {broke} com a banca quebrada.", { up: share(s.up, s.total), broke: share(s.broke, s.total) })) : t("A acender o céu do Duplo")} />
      <Counts summary={s} currency={profile.currency} />
      {s && plan && showPlanSummary && (
        <p className="notice">
          {rich("Nas mesmas mil sequências de mercado, o modelo estima banca quebrada em <b>{plan}</b> ao seguir o plano e <b>{duplo}</b> com os hábitos do Duplo. A diferença vem das hipóteses de comportamento, não é uma medição de perdas futuras.", { plan: share(plan.broke, plan.total), duplo: share(s.broke, s.total) })}
        </p>
      )}

      <h3>{t("O que aprendi sobre ti")}</h3>
      <ul className="rules">{sentence(m, h).map((line) => <li key={line}>{line}</li>)}</ul>
      <label className="field">
        <span>{t("Subo o valor depois de um loss em {p} das vezes", { p: whole(h.over) })}</span>
        <input type="range" min={0} max={100} step={1} value={Math.round(h.over * 100)} onChange={(e) => setFixed((f) => ({ ...f, over: Number(e.target.value) / 100 }))} />
      </label>
      <label className="field">
        <span>{t("Passo o stop em {p} das sessões em que ele manda parar", { p: whole(h.stop) })}</span>
        <input type="range" min={0} max={100} step={1} value={Math.round(h.stop * 100)} onChange={(e) => setFixed((f) => ({ ...f, stop: Number(e.target.value) / 100 }))} />
      </label>
      {(fixed.over !== undefined || fixed.stop !== undefined) && <p className="small">{t("Corrigiste o que medi.")} <button type="button" className="inline-link" onClick={() => setFixed({})}>{t("Voltar ao medido")}</button></p>}
      <p className="fineprint">{t("Só entram hábitos que mexem na banca por contas. O ritmo e a hora do dia só aparecem como avisos durante a sessão. «Passar o stop» só é conhecido quando dizes que saíste do plano ou pelas entradas de um print importado.")}</p>

      {s && sa && sb && (
        <>
          <h3>{t("O hábito que mais pesa")}</h3>
          <p className="small">{rich("Tirando um de cada vez, na mesma sorte, a banca quebra em: sem subir o valor depois de um loss, <b>{a}</b>; sem passar o stop, <b>{b}</b>; com os dois, <b>{both}</b>.", { a: share(sa.broke, sa.total), b: share(sb.broke, sb.total), both: share(s.broke, s.total) })}</p>
          {heaviest && s.broke > 0 && <p className="notice">{heaviest === "over" ? t("O que mais pesa é subir o valor depois de um loss.") : t("O que mais pesa é passar o stop.")} {t("Um sozinho pode quase não quebrar nada; juntos, é onde a banca se parte.")}</p>}
        </>
      )}

      <details className="deeper" open>
        <summary>{t("Em que premissas isto assenta")}</summary>
        <ul className="rules">
          <li>{t("Acerto de {rate}", { rate: pct(rate) })}{margin ? t("; no diário o teu é {mine} com faixa estatística de 95% entre {lo} e {hi} em {n} entradas", { mine: pct((hist.wins / hist.total) * 100), lo: pct(margin.lo * 100), hi: pct(margin.hi * 100), n: hist.total }) : ""}. {t("O céu usa uma taxa fixa por cenário; não sorteia dentro da faixa.")}</li>
          <li>{mode === "binary" ? t("Payout de {n}%", { n: BINARY_PAYOUT }) : t("Alvo médio do teu plano")}{t(", sorteios independentes, sem custos nem spread. Para forex, os custos reais ainda não entram.")}</li>
          <li>{t("O período analisado é o histórico que ainda está no teu diário ({period}); dados apagados ou de outros modos não entram.", { period })}</li>
          <li>{t("As taxas de comportamento usam a fração observada quando há amostra suficiente. A margem é mostrada à parte; as mil simulações não modelam a incerteza estatística.")}</li>
          <li>{t("É um {mode} em cenário amigável: assume que o acerto não piora quando perdes o controlo.", { mode: t(MODES[mode].label).toLowerCase() })}</li>
        </ul>
        <label className="field">
          <span>{t("E se o acerto cair {points} quando perco o controlo?", { points: drop ? t("{n} pontos", { n: String(drop).replace(".", ",") }) : t("(0 pontos)") })}</span>
          <input type="range" min={0} max={15} step={1} value={drop} onChange={(e) => setDrop(Number(e.target.value))} />
        </label>
        {drop > 0 && <p className="small">{t("Isto é um «e se», não é uma medição.")}</p>}
      </details>
      <p className="fineprint">{t("Hipóteses de produto, ainda não testadas com traders reais. O Duplo não mostra valores nem é uma gestão que se possa escolher. {n} sorteios, código determinístico, sem IA.", { n: NIGHTS })}</p>
    </div>
  );
}

/** Depois de um loss, na sessão: o que costuma acontecer a quem sobe o valor aqui, e ao lado a pausa de um minuto. */
export function LiveDuplo({ session, days, rate, despair, onPause }: { session: Session; days: Day[]; rate: number; despair: boolean; onPause: () => void }) {
  const m = useMeasured(days, modeOf(session.rules));
  const last = [...session.entries].reverse().find((e) => e.outcome !== "draw");
  const after = !!last && last.outcome === "loss" && session.entries[session.entries.length - 1] === last && !session.ended && !despair;
  const h = habitsOf(m);
  const personal = h.personal.over;
  const raise = useMemo(() => (after ? (i: number) => fromHereRaising(session, rate, i, h) : null), [after, session, rate, h]);
  const plan = useMemo(() => (after ? (i: number) => fromHere(session, rate, i) : null), [after, session, rate]);
  const x = useLights(raise);
  const y = useLights(plan);
  if (!after) return null;
  const broke = x.ready && y.ready ? [summarize(x.lights).broke, summarize(y.lights).broke] : null;
  return (
    <div className="notice risk duplo-live" role="status">
      {personal ? (
        <p>{t("Nas últimas {n} vezes aqui, subiste o valor {k}.", { n: m.over.n, k: m.over.k })}{broke ? ` ${t("Quem sobe aqui quebra a banca em {up} das mil sortes; quem segue o plano, em {plan}.", { up: share(broke[0], NIGHTS), plan: share(broke[1], NIGHTS) })}` : ` ${t("A calcular as mil sortes…")}`}</p>
      ) : (
        <p>{t("Depois de um loss, quem sobe o valor para recuperar costuma ir mais longe do que queria.")}{broke ? ` ${t("Nesta sessão, quem sobe aqui quebra a banca em {up} das mil sortes; quem segue o plano, em {plan}.", { up: share(broke[0], NIGHTS), plan: share(broke[1], NIGHTS) })}` : ""} {t("É um exemplo genérico: ainda só tenho {times} depois de um loss no teu diário.", { times: times(m.over.n) })}</p>
      )}
      <button type="button" className="link-button" onClick={onPause}>{t("Fazer a pausa de 1 minuto")}</button>
    </div>
  );
}

export const isDespair = (session: Session): boolean => {
  const mood = [...session.entries].reverse().find((e) => e.mood)?.mood;
  return !!mood && soundsHopeless(mood.note);
};

/** No fecho do dia: a adesão ao plano, o Duplo a encolher e o boletim (o que o céu previa contra o que aconteceu). */
export function DayClose({ day, days, today, rate }: { day: Day; days: Day[]; today: string; rate: number }) {
  const { followed, total } = adherence(day.session);
  const mode = modeOf(day.session.rules);
  const sameMode = useMemo(() => days.filter((d) => modeOf(d.session.rules) === mode), [days, mode]);
  const shrink = useMemo(() => shrinking([...sameMode, day].filter((d) => d.session.entries.length).map((d) => ({ session: d.session, followedPlan: d.followedPlan, imported: d.imported, date: d.date })), today), [sameMode, day, today]);
  const [open, setOpen] = useState(false);
  const bull = useMemo(() => (open ? bulletin(sameMode.filter((d) => d.session.ended), rate) : null), [open, sameMode, rate]);
  if (!total) return null;
  return (
    <div className="duplo-close">
      <p className="notice">{total === 1 ? t("Hoje seguiste o plano em {followed} de 1 entrada.", { followed }) : t("Hoje seguiste o plano em {followed} de {total} entradas.", { followed, total })}</p>
      {shrink && (
        <p className="small">{t("Subir o valor depois de um loss: {before} nos 7 dias anteriores, {now} nos últimos 7.", { before: whole(shrink.before.p), now: whole(shrink.now.p) })} {shrink.now.p < shrink.before.p ? t("O teu Duplo está a encolher.") : shrink.now.p > shrink.before.p ? t("O teu Duplo está a crescer: é um sinal, não uma sentença.") : t("O teu Duplo ficou igual.")}</p>
      )}
      <details className="deeper" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>{t("Boletim: o que o céu previa e o que aconteceu")}</summary>
        {open && (bull ? (
          <p className="small">{t("Nas últimas {n} sessões, o céu previa {predicted} de sessões a ganhar e {actual} acabaram a ganhar. Serve para ver se o céu é honesto contigo; com poucas sessões, a margem é grande.", { n: bull.sessions, predicted: whole(bull.predicted), actual: whole(bull.actual) })}</p>
        ) : (
          <p className="small">{t("Ainda não há sessões fechadas suficientes (5) para um boletim.")}</p>
        ))}
      </details>
    </div>
  );
}
