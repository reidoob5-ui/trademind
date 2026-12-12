import { useMemo, useState } from "react";
import { soundsHopeless } from "../../shared/mood";
import { adherence, bulletin, fromHereRaising, habitsOf, measure, monthDuplo, nightDuplo, shrinking, wilson, without, MIN_AFTER_LOSS, MIN_STOPS, type Habits, type Measured, type Rate } from "../../shared/duplo";
import { MODES, modeOf } from "../../shared/modes";
import { BINARY_PAYOUT, NIGHTS, fromHere, observed, summarize, type Summary } from "../../shared/night";
import type { Session } from "../../shared/management";
import type { Profile, TradeMode } from "../../shared/types";
import type { Day } from "../storage";
import { Counts, Sky, pct, share, useLights } from "./Sky";

export type Sees = "plan" | "duplo" | "both";

const span = (r: Rate) => `${Math.round(r.lo * 100)}% a ${Math.round(r.hi * 100)}%`;
const whole = (p: number) => `${Math.round(p * 100)}%`;
const times = (n: number) => `${n} ${n === 1 ? "vez" : "vezes"}`;

/** Os hábitos medidos no diário (sessões da app e prints importados). */
export const useMeasured = (days: Day[], mode?: TradeMode): Measured => useMemo(() => measure(days, mode), [days, mode]);

/** O selector «Plano, Duplo, Os dois». */
export function SkySelector({ value, onChange }: { value: Sees; onChange: (v: Sees) => void }) {
  return (
    <div className="chips" role="group" aria-label="Que céu ver">
      {([["plan", "Plano"], ["duplo", "Duplo"], ["both", "Os dois"]] as const).map(([k, label]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{label}</button>
      ))}
    </div>
  );
}

const sentence = (m: Measured, h: Habits): string[] => {
  const out: string[] = [];
  if (h.personal.over) out.push(`Depois de um loss, usaste mais do que o plano em ${m.over.k} de ${m.over.n} vezes (${whole(m.over.p)}, margem ${span(m.over)}), em média ${String(Math.round(h.ratio * 10) / 10).replace(".", ",")} vezes o valor do plano.`);
  else out.push(`Ainda só tenho ${times(m.over.n)} depois de um loss no teu diário e preciso de ${MIN_AFTER_LOSS} para separar o teu hábito da sorte.`);
  if (h.personal.stop) out.push(`Quando o stop loss mandou parar, continuaste em ${m.stop.k} de ${m.stop.n} sessões (${whole(m.stop.p)}, margem ${span(m.stop)}).`);
  else out.push(`Ainda só tenho ${times(m.stop.n)} em que o stop loss mandou parar e preciso de ${MIN_STOPS}.`);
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
  const period = dates.length ? `${dates[0].split("-").reverse().join("/")}–${dates[dates.length - 1].split("-").reverse().join("/")}` : "sem operações registadas";

  return (
    <div className="duplo">
      <div className="section-kicker">O DUPLO</div>
      <h3>O céu de quem age como o teu diário mostra</h3>
      {generic ? (
        <p className="notice risk">Este é um Duplo <b>genérico</b>, não és tu: ainda preciso de {MIN_AFTER_LOSS} sequências depois de loss e {MIN_STOPS} stops observados para medir os dois hábitos separadamente.</p>
      ) : (
        <p className="small">Este Duplo usa o que aprendi do teu diário ({period}). Podes corrigir tudo abaixo.</p>
      )}
      <Sky lights={sky.lights} own="waiting" label={s ? `Mil ${view === "month" ? "meses" : "noites"} do Duplo: ${share(s.up, s.total)} a ganhar, ${share(s.broke, s.total)} com a banca quebrada.` : "A acender o céu do Duplo"} />
      <Counts summary={s} currency={profile.currency} />
      {s && plan && showPlanSummary && (
        <p className="notice">
          Nas mesmas mil sequências de mercado, o modelo estima banca quebrada em <b>{share(plan.broke, plan.total)}</b> ao seguir o plano e <b>{share(s.broke, s.total)}</b> com os hábitos do Duplo. A diferença vem das hipóteses de comportamento, não é uma medição de perdas futuras.
        </p>
      )}

      <h3>O que aprendi sobre ti</h3>
      <ul className="rules">{sentence(m, h).map((t) => <li key={t}>{t}</li>)}</ul>
      <label className="field">
        <span>Subo o valor depois de um loss em {whole(h.over)} das vezes</span>
        <input type="range" min={0} max={100} step={1} value={Math.round(h.over * 100)} onChange={(e) => setFixed((f) => ({ ...f, over: Number(e.target.value) / 100 }))} />
      </label>
      <label className="field">
        <span>Passo o stop em {whole(h.stop)} das sessões em que ele manda parar</span>
        <input type="range" min={0} max={100} step={1} value={Math.round(h.stop * 100)} onChange={(e) => setFixed((f) => ({ ...f, stop: Number(e.target.value) / 100 }))} />
      </label>
      {(fixed.over !== undefined || fixed.stop !== undefined) && <p className="small">Corrigiste o que medi. <button type="button" className="inline-link" onClick={() => setFixed({})}>Voltar ao medido</button></p>}
      <p className="fineprint">Só entram hábitos que mexem na banca por contas. O ritmo e a hora do dia só aparecem como avisos durante a sessão. «Passar o stop» só é conhecido quando dizes que saíste do plano ou pelas entradas de um print importado.</p>

      {s && sa && sb && (
        <>
          <h3>O hábito que mais pesa</h3>
          <p className="small">Tirando um de cada vez, na mesma sorte, a banca quebra em: sem subir o valor depois de um loss, <b>{share(sa.broke, sa.total)}</b>; sem passar o stop, <b>{share(sb.broke, sb.total)}</b>; com os dois, <b>{share(s.broke, s.total)}</b>.</p>
          {heaviest && s.broke > 0 && <p className="notice">{heaviest === "over" ? "O que mais pesa é subir o valor depois de um loss." : "O que mais pesa é passar o stop."} Um sozinho pode quase não quebrar nada; juntos, é onde a banca se parte.</p>}
        </>
      )}

      <details className="deeper" open>
        <summary>Em que premissas isto assenta</summary>
        <ul className="rules">
          <li>Acerto de {pct(rate)}{margin ? `; no diário o teu é ${pct((hist.wins / hist.total) * 100)} com faixa estatística de 95% entre ${pct(margin.lo * 100)} e ${pct(margin.hi * 100)} em ${hist.total} entradas` : ""}. O céu usa uma taxa fixa por cenário; não sorteia dentro da faixa.</li>
          <li>{mode === "binary" ? `Payout de ${BINARY_PAYOUT}%` : "Alvo médio do teu plano"}, sorteios independentes, sem custos nem spread. Para forex, os custos reais ainda não entram.</li>
          <li>O período analisado é o histórico que ainda está no teu diário ({period}); dados apagados ou de outros modos não entram.</li>
          <li>As taxas de comportamento usam a fração observada quando há amostra suficiente. A margem é mostrada à parte; as mil simulações não modelam a incerteza estatística.</li>
          <li>É um {MODES[mode].label.toLowerCase()} em cenário amigável: assume que o acerto não piora quando perdes o controlo.</li>
        </ul>
        <label className="field">
          <span>E se o acerto cair {drop ? `${String(drop).replace(".", ",")} pontos` : "(0 pontos)"} quando perco o controlo?</span>
          <input type="range" min={0} max={15} step={1} value={drop} onChange={(e) => setDrop(Number(e.target.value))} />
        </label>
        {drop > 0 && <p className="small">Isto é um «e se», não é uma medição.</p>}
      </details>
      <p className="fineprint">Hipóteses de produto, ainda não testadas com traders reais. O Duplo não mostra valores nem é uma gestão que se possa escolher. {NIGHTS} sorteios, código determinístico, sem IA.</p>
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
        <p>Nas últimas {m.over.n} vezes aqui, subiste o valor {m.over.k}.{broke ? ` Quem sobe aqui quebra a banca em ${share(broke[0], NIGHTS)} das mil sortes; quem segue o plano, em ${share(broke[1], NIGHTS)}.` : " A calcular as mil sortes…"}</p>
      ) : (
        <p>Depois de um loss, quem sobe o valor para recuperar costuma ir mais longe do que queria.{broke ? ` Nesta sessão, quem sobe aqui quebra a banca em ${share(broke[0], NIGHTS)} das mil sortes; quem segue o plano, em ${share(broke[1], NIGHTS)}.` : ""} É um exemplo genérico: ainda só tenho {times(m.over.n)} depois de um loss no teu diário.</p>
      )}
      <button type="button" className="link-button" onClick={onPause}>Fazer a pausa de 1 minuto</button>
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
      <p className="notice">Hoje seguiste o plano em {followed} de {total} {total === 1 ? "entrada" : "entradas"}.</p>
      {shrink && (
        <p className="small">Subir o valor depois de um loss: {whole(shrink.before.p)} nos 7 dias anteriores, {whole(shrink.now.p)} nos últimos 7. {shrink.now.p < shrink.before.p ? "O teu Duplo está a encolher." : shrink.now.p > shrink.before.p ? "O teu Duplo está a crescer: é um sinal, não uma sentença." : "O teu Duplo ficou igual."}</p>
      )}
      <details className="deeper" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>Boletim: o que o céu previa e o que aconteceu</summary>
        {open && (bull ? (
          <p className="small">Nas últimas {bull.sessions} sessões, o céu previa {whole(bull.predicted)} de sessões a ganhar e {whole(bull.actual)} acabaram a ganhar. Serve para ver se o céu é honesto contigo; com poucas sessões, a margem é grande.</p>
        ) : (
          <p className="small">Ainda não há sessões fechadas suficientes (5) para um boletim.</p>
        ))}
      </details>
    </div>
  );
}
