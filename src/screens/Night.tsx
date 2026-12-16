import { useMemo, useState } from "react";
import { t } from "../i18n";
import { tx } from "../../shared/t";
import { Sparkles } from "lucide-react";
import { expectedBank, type BankEvent } from "../../shared/bank";
import { METHODS, balanceOf, breakEvenRate, kellyFraction, profileErrors, type Session } from "../../shared/management";
import { MODES, maxRiskOf, modeOf } from "../../shared/modes";
import { BINARY_PAYOUT, MIN_ENTRIES, MONTH_DAYS, NIGHTS, entryCap, fromHere, hitRateInterval, lightOf, month, night, observed, simPayout, simRules, startingRate, stillMatches, summarize, truth, type Observed, type Truth } from "../../shared/night";
import type { Profile } from "../../shared/types";
import { methodText } from "../../shared/setup";
import { dateKey, type Day } from "../storage";
import { Counts, Sky, money, pct, rich, share, useLights } from "./Sky";
import { DuploSky, SkySelector, type Sees } from "./Duplo";
import { lossLimitText } from "../../shared/setup";

const stopsText = (p: Profile) =>
  [lossLimitText(p.stopLosses, p.stopLossMode), p.stopWins ? t("{n} wins", { n: p.stopWins }) : "", p.profitTargetPct ? t("meta de lucro de {n}% da banca inicial", { n: p.profitTargetPct }) : "", p.lossLimitPct ? t("perda acumulada de {n}% da banca inicial desta sessão", { n: p.lossLimitPct }) : "", p.maxEntries ? t("{n} entradas", { n: p.maxEntries }) : ""].filter(Boolean).join(t(" ou "));

const TRUTH: Record<Truth, (diary: string) => string> = {
  few: (d) => (d ? t("O teu diário mostra {d}. Ainda é cedo para saber se é método ou sorte.", { d }) : t("Ainda não tens entradas no diário. Cada sessão que registas aproxima-te desta resposta.")),
  above: (d) => t("O teu diário mostra {d}, acima do necessário para empatar. É um bom sinal, não é uma garantia.", { d }),
  below: (d) => t("O teu diário mostra {d}, abaixo do necessário para empatar. Com dinheiro real, ainda não: volta à conta demo e revê o setup.", { d }),
  unclear: (d) => t("O teu diário mostra {d}. Ainda não dá para dizer se está acima ou abaixo do necessário: pode ser sorte.", { d }),
};

const describe = (what: "meses" | "noites", s: ReturnType<typeof summarize> | null) =>
  s
    ? what === "meses"
      ? t("Mil meses possíveis: {up} acabam a ganhar, {down} a perder e {broke} com a banca quebrada.", { up: share(s.up, s.total), down: share(s.down, s.total), broke: share(s.broke, s.total) })
      : t("Mil noites possíveis: {up} acabam a ganhar, {down} a perder e {broke} com a banca quebrada.", { up: share(s.up, s.total), down: share(s.down, s.total), broke: share(s.broke, s.total) })
    : t("A acender o céu");

type Scenario = "base" | "prudent" | "custom";
type Commitment = { date: string; rule: string; at: number } | null;

function SimulationBasis({ days, mode, history, rate, baseRate, scenario }: { days: Day[]; mode: "binary" | "forex"; history: Observed; rate: number; baseRate: number; scenario: Scenario }) {
  const interval = hitRateInterval(history.wins, history.total);
  const sampleDays = days.filter((d) => modeOf(d.session.rules) === mode && d.session.entries.some((e) => e.outcome !== "draw"));
  const dates = sampleDays.map((d) => d.date).sort();
  const period = dates.length ? `${dates[0].split("-").reverse().join("/")}–${dates[dates.length - 1].split("-").reverse().join("/")}` : t("sem operações registadas");
  const usedHistory = history.total >= MIN_ENTRIES;
  const title = scenario === "custom" ? t("HIPÓTESE ESCOLHIDA POR TI") : scenario === "prudent" ? t("CENÁRIO PRUDENTE · AMOSTRA") : usedHistory ? t("BASEADO NO TEU DIÁRIO") : t("BASE PROVISÓRIA · SEM AMOSTRA SUFICIENTE");
  const observedRate = history.total ? pct((history.wins / history.total) * 100) : "—";
  const intervalText = interval ? t("{low} a {high}", { low: pct(interval.low * 100), high: pct(interval.high * 100) }) : "";
  const imported = sampleDays.filter((d) => d.imported).reduce((n, d) => n + d.session.entries.filter((e) => e.outcome !== "draw").length, 0);

  return (
    <div className={`simulation-basis ${scenario === "custom" ? "custom" : ""}`} aria-live="polite">
      <div className="basis-kicker">{title}</div>
      {scenario === "custom" ? (
        <p>{rich("O céu usa <b>{rate}</b>, uma hipótese que escolheste — não a taxa medida no teu diário.", { rate: pct(rate) })}</p>
      ) : scenario === "prudent" && interval ? (
        <p>{rich("Usa o limite inferior da faixa estatística de 95% (<b>{rate}</b>) para testar um cenário cauteloso. Não é uma previsão.", { rate: pct(rate) })}</p>
      ) : usedHistory ? (
        <p>{rich("Usa o teu resultado observado: <b>{wins} wins em {total} operações decisivas ({rate})</b>, no modo {mode}. Empates não contam.", { wins: history.wins, total: history.total, rate: observedRate, mode: t(MODES[mode].label).toLowerCase() })}</p>
      ) : (
        <p>{rich("Ainda não usa o teu acerto: tens <b>{total} de {min} operações decisivas</b>. Para já, parte de {rate} como hipótese de referência, não como resultado teu.", { total: history.total, min: MIN_ENTRIES, rate: pct(baseRate) })}</p>
      )}
      <p className="small">
        {period}{imported ? t(" · inclui {n} operações importadas e confirmadas", { n: imported }) : ""}
        {usedHistory && scenario === "base" && interval ? t(" · faixa estatística de 95%: {interval}; os cenários usam a taxa central de {rate}", { interval: intervalText, rate: observedRate }) : ""}
      </p>
    </div>
  );
}

function DisciplineCommitment({ rules, today, commitment, onCommit }: { rules: Profile; today: string; commitment: Commitment; onCommit?: (rule: string) => void }) {
  const todayCommitment = commitment?.date === today ? commitment : null;
  const [selected, setSelected] = useState(todayCommitment?.rule ?? rules.setupRules[0] ?? "");
  const [editing, setEditing] = useState(!todayCommitment);
  if (!onCommit || !rules.setupRules.length) return null;

  return (
    <div className="discipline-commitment">
      <div className="basis-kicker">{t("DA SIMULAÇÃO À TUA PRÓXIMA ESCOLHA")}</div>
      {todayCommitment && !editing ? (
        <>
          <p>{t("Hoje, a regra que escolheste proteger é:")}</p>
          <strong>{todayCommitment.rule}</strong>
          <button type="button" className="inline-link" onClick={() => setEditing(true)}>{t("Mudar compromisso")}</button>
        </>
      ) : (
        <>
          <p>{t("Escolhe uma regra do teu setup para levares contigo para a sessão. Sem promessas de lucro: só um compromisso de processo.")}</p>
          <label className="field">
            <span>{t("Hoje vou proteger esta regra")}</span>
            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
              {rules.setupRules.map((rule) => <option key={rule} value={rule}>{rule}</option>)}
            </select>
          </label>
          <button type="button" className="nav-button" disabled={!selected} onClick={() => { onCommit(selected); setEditing(false); }}>{t("Assumir este compromisso")}</button>
        </>
      )}
    </div>
  );
}

/** A aba Noite 1001: o céu do trader, com a banca, o modo e a gestão dele. */
export default function Night({ profile, days, bank, duplo = true, today = dateKey(), commitment = null, onCommitment }: { profile: Profile; days: Day[]; bank: BankEvent[]; today?: string; commitment?: Commitment; onCommitment?: (rule: string) => void; duplo?: boolean }) {
  const mode = modeOf(profile);
  const real = days.filter((d) => !d.imported);
  const lastSameMode = [...real].reverse().find((d) => modeOf(d.session.rules) === mode);
  const payout = simPayout(mode, lastSameMode?.session.rules.payoutPct ?? profile.payoutPct);
  const history = observed(days, mode);
  const initial = startingRate(history, mode, payout);

  const [view, setView] = useState<"night" | "month">("night");
  const [sees, setSees] = useState<Sees>("plan");
  const [bankText, setBankText] = useState(() => String(expectedBank(real, bank) ?? profile.startingBalance));
  const [risk, setRisk] = useState(profile.riskPct);
  const [scenario, setScenario] = useState<Scenario>("base");
  const [guess, setGuess] = useState(initial);
  const interval = hitRateInterval(history.wins, history.total);
  const rate = scenario === "prudent" && interval ? interval.low * 100 : scenario === "custom" ? guess : initial;
  const balance = Number(bankText.replace(",", "."));
  const rateMin = Math.min(10, initial, interval ? interval.low * 100 : initial);
  const rateMax = Math.max(80, initial, interval ? interval.high * 100 : initial);

  const rules = useMemo(() => (balance > 0 ? simRules(profile, balance, payout, risk) : null), [profile, balance, payout, risk]);
  const error = rules ? (profileErrors(rules)[0] ?? "") : t("Escreve a tua banca para acender o céu.");
  const usable = error ? null : rules;
  const make = useMemo(() => (usable ? (i: number) => (view === "month" ? month(usable, rate, i) : night(usable, rate, false, i)) : null), [usable, rate, view]);
  const makeRecovering = useMemo(() => (usable && view === "month" ? (i: number) => month(usable, rate, i, true) : null), [usable, rate, view]);
  const sky = useLights(make);
  const recovering = useLights(makeRecovering);
  const summary = sky.ready ? summarize(sky.lights) : null;

  const breakEven = breakEvenRate(payout);
  const verdict = truth(history, breakEven);
  const diary = history.total ? history.total === 1 ? t("{rate} de acerto em 1 entrada", { rate: pct((history.wins / history.total) * 100) }) : t("{rate} de acerto em {n} entradas", { rate: pct((history.wins / history.total) * 100), n: history.total }) : "";
  const perDay = profile.sessionsPerDay ?? 1;
  const payoutText = mode === "binary" ? t("payout de {n}%", { n: BINARY_PAYOUT }) : t("alvo médio de {n}% do risco", { n: payout });

  return (
    <section className="panel night">
      <div className="section-kicker">{t("NOITE 1001")}</div>
      <h2>{t("Mil noites antes da tua")}</h2>
      <p className="lead">{t("Cada luz é um cenário simulado — não uma noite real nem uma previsão. As mil sequências usam as regras e o acerto indicados abaixo; ao mudar as escolhas, comparamos o mesmo conjunto de sortes.")}</p>
      <div className="chips" role="group" aria-label={t("O que simular")}>
        <button type="button" aria-pressed={view === "night"} onClick={() => setView("night")}>{t("Uma noite")}</button>
        <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")}>{t("Um mês ({n} dias)", { n: MONTH_DAYS })}</button>
      </div>
      <p className="small">{t(MODES[mode].label)} · {payoutText} · {usable ? methodText(usable) : t(METHODS[profile.method].label)}{usable ? t(" · para com {stops}", { stops: stopsText(usable) }) : ""}</p>

      <label className="field">
        <span>{t("Banca ({currency})", { currency: profile.currency })}</span>
        <input type="number" inputMode="decimal" min={0} value={bankText} onChange={(e) => setBankText(e.target.value)} />
      </label>
      {profile.method === "kelly" || profile.method === "masaniello" ? (
        <p className="small">{t("No {method}, quem calcula o valor de cada entrada é a gestão.", { method: t(METHODS[profile.method].label) })}</p>
      ) : (
        <label className="field">
          <span>{t("Entrada inicial: {risk}", { risk: pct(risk) })}{balance > 0 ? ` (${money((balance * risk) / 100, profile.currency)})` : ""}</span>
          <input type="range" min={0.1} max={maxRiskOf(profile)} step={0.1} value={risk} onChange={(e) => setRisk(Number(e.target.value))} />
        </label>
      )}
      <label className="field">
        <span>{t("Acerto simulado: {rate}", { rate: pct(rate) })}</span>
        <div className="chips scenario-choices" role="group" aria-label={t("Base do acerto simulado")}>
          <button type="button" aria-pressed={scenario === "base"} onClick={() => setScenario("base")}>{t("Base")}</button>
          <button type="button" disabled={!interval || history.total < MIN_ENTRIES} aria-pressed={scenario === "prudent"} onClick={() => setScenario("prudent")}>{t("Prudente · faixa 95%")}</button>
          <button type="button" aria-pressed={scenario === "custom"} onClick={() => { setGuess(initial); setScenario("custom"); }}>{t("E se…")}</button>
        </div>
        <input aria-label={t("Taxa de acerto da simulação")} type="range" min={rateMin} max={rateMax} step={0.1} value={rate} onChange={(e) => { setGuess(Number(e.target.value)); setScenario("custom"); }} />
      </label>
      <SimulationBasis days={days} mode={mode} history={history} rate={rate} baseRate={initial} scenario={scenario} />
      {scenario !== "base" && <button type="button" className="inline-link" onClick={() => setScenario("base")}>{t("Voltar à base")}</button>}
      {risk !== profile.riskPct && <p className="small">{t("Estás só a experimentar: o teu plano continua com {risk}.", { risk: pct(profile.riskPct) })}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {duplo ? <SkySelector value={sees} onChange={setSees} /> : <p className="small">{t("O Céu Duplo (o segundo céu, com os teus hábitos) está no plano Premium.")}</p>}
      {sees !== "duplo" && (
        <>
          {sees === "both" && <h3>{t("O céu do plano")}</h3>}
          <Sky lights={sky.lights} own="waiting" label={describe(view === "month" ? "meses" : "noites", summary)} />
          <Counts summary={summary} currency={profile.currency} />
        </>
      )}
      <DisciplineCommitment rules={profile} today={today} commitment={commitment} onCommit={onCommitment} />
      {sees !== "plan" && <DuploSky profile={profile} rules={usable} rate={rate} view={view} plan={summary} days={days} showPlanSummary />}
      {sees !== "duplo" && summary && <p className="small">{t("Em 8 de cada 10 casos acabas entre {low} e {high}.", { low: money(summary.low, profile.currency), high: money(summary.high, profile.currency) })}</p>}
      {sees !== "duplo" && view === "month" && summary && recovering.ready && (
        <p className="notice risk">
          {rich("E se subisses o valor para recuperar cada loss? Com as mesmas mil sortes, a banca quebrava em <b>{recover}</b> dos meses. Seguindo o teu plano, em <b>{plan}</b>.", { recover: share(summarize(recovering.lights).broke, NIGHTS), plan: share(summary.broke, summary.total) })}
        </p>
      )}

      <h3>{t("O último véu")}</h3>
      <p className="small">{t("Com {payout}, precisas de acertar mais de {rate} só para não perder.", { payout: payoutText, rate: pct(breakEven) })}</p>
      <p className={verdict === "below" ? "notice risk" : "notice"}>{TRUTH[verdict](diary)}</p>

      <p className="fineprint">
        {t("Não prevê o mercado nem promete lucro. Cada operação é um sorteio independente com o acerto simulado")}{mode === "forex" ? t("; ganha o teu alvo ou perde o risco, sem spread nem comissões") : ""}. {t("Cada sessão tem no máximo {n} entradas", { n: entryCap(usable ?? profile) })}{view === "month" ? (perDay === 1 ? t("; o mês tem {days} dias com 1 sessão por dia, e um stop loss fecha o dia", { days: MONTH_DAYS }) : t("; o mês tem {days} dias com {n} sessões por dia, e um stop loss fecha o dia", { days: MONTH_DAYS, n: perDay })) : ""}.
      </p>
    </section>
  );
}

function Opener({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: string }) {
  return (
    <button type="button" className="night-open" aria-expanded={open} onClick={onToggle}>
      <Sparkles size={15} aria-hidden="true" />
      {open ? t("Fechar o céu") : t(children)}
    </button>
  );
}

/** Antes de abrir a sessão: as mil noites com a banca que o trader acabou de escrever e o travão de hoje. */
export function NightPreview({ profile, days, balance, payout, cautious, duplo = true, today = dateKey(), commitment = null, onCommitment }: { profile: Profile; days: Day[]; balance: number; payout: number; cautious: boolean; today?: string; commitment?: Commitment; onCommitment?: (rule: string) => void; duplo?: boolean }) {
  const [open, setOpen] = useState(false);
  const mode = modeOf(profile);
  const typed = payout > 0 ? payout : profile.payoutPct;
  const used = simPayout(mode, typed);
  const history = observed(days, mode);
  const rate = startingRate(history, mode, used);
  const rules = useMemo(() => (open && balance > 0 ? simRules(profile, balance, used) : null), [open, profile, balance, used]);
  const error = rules ? (profileErrors(rules)[0] ?? "") : "";
  const make = useMemo(() => (rules && !error ? (i: number) => night(rules, rate, cautious, i) : null), [rules, error, rate, cautious]);
  const sky = useLights(make);
  const summary = sky.ready ? summarize(sky.lights) : null;
  const [sees, setSees] = useState<Sees>("plan");

  return (
    <div className="night-box">
      <Opener open={open} onToggle={() => setOpen((v) => !v)}>{tx("Ver as mil noites antes de abrir")}</Opener>
      {open &&
        (!(balance > 0) ? (
          <p className="small">{t("Escreve a banca de agora para acender o céu.")}</p>
        ) : error ? (
          <p className="error" role="alert">{error}</p>
        ) : (
          <>
            {duplo && <SkySelector value={sees} onChange={setSees} />}
            <SimulationBasis days={days} mode={mode} history={history} rate={rate} baseRate={rate} scenario="base" />
            {sees !== "duplo" && (
              <>
                <Sky lights={sky.lights} own="waiting" label={describe("noites", summary)} />
                <Counts summary={summary} currency={profile.currency} />
              </>
            )}
            <DisciplineCommitment rules={profile} today={today} commitment={commitment} onCommit={onCommitment} />
            {sees !== "plan" && <DuploSky profile={profile} rules={rules} rate={rate} view="night" plan={summary} days={days} showPlanSummary />}
            <p className="small">
              {t("Acerto simulado: {rate}.", { rate: pct(rate) })}{mode === "binary" ? ` ${t("Payout de {n}% na simulação", { n: BINARY_PAYOUT })}${payout > 0 && payout !== BINARY_PAYOUT ? ` ${t("(a sessão usa os {n}% que escreveste)", { n: payout })}` : ""}.` : ""}{cautious ? ` ${t("Com o travão de hoje: metade do valor e um só loss.")}` : ""}
            </p>
          </>
        ))}
    </div>
  );
}

/** Durante a sessão: apaga as luzes que já não podem acontecer e continua daqui para a frente. */
export function LiveSky({ session, rate, days = [] }: { session: Session; rate?: number; days?: Day[] }) {
  const [open, setOpen] = useState(false);
  const mode = modeOf(session.rules);
  const history = observed(days, mode);
  const baseRate = startingRate(history, mode, simPayout(mode, session.rules.payoutPct));
  const p = rate ?? baseRate;
  const make = useMemo(() => (open ? (i: number) => ({ ...fromHere(session, p, i), alive: stillMatches(session, p, i) }) : null), [open, session, p]);
  const sky = useLights(make);
  const summary = sky.ready ? summarize(sky.lights) : null;
  const alive = sky.ready ? sky.lights.filter((l) => l.alive).length : 0;
  const now = balanceOf(session);
  const currency = session.rules.currency;
  const played = session.entries.some((e) => e.outcome !== "draw");
  // Kelly sem vantagem ao payout simulado: o plano mandaria não entrar, não há futuro para mostrar.
  if (session.rules.method === "kelly" && kellyFraction({ ...session.rules, payoutPct: simPayout(mode, session.rules.payoutPct) }) <= 0)
    return <p className="small">{t("Com payout de {n}% e o acerto que declaraste, o Kelly mandaria não operar: não há céu para simular.", { n: BINARY_PAYOUT })}</p>;

  return (
    <div className="night-box">
      <Opener open={open} onToggle={() => setOpen((v) => !v)}>{session.ended ? tx("Ver a tua noite entre as mil") : tx("Ver o meu céu agora")}</Opener>
      {open && (
        <>
          <SimulationBasis days={days} mode={mode} history={history} rate={p} baseRate={baseRate} scenario="base" />
          <Sky lights={sky.lights} faded={sky.lights.map((l) => !l.alive)} own={played ? lightOf(session.rules.startingBalance, now) : "waiting"} label={sky.ready ? t("{n} das mil noites têm os mesmos resultados que tu.", { n: alive }) : t("A acender o céu")} />
          {sky.ready && (
            <p className="lead center">
              {!played ? t("As mil ainda são possíveis. Cada resultado apaga as que já não podem acontecer.") : alive === 0 ? t("Já nenhuma das mil é igual à tua. Esta é só tua: a 1001.ª.") : alive === 1 ? t("1 das mil luzes teve os mesmos resultados que tu. As outras apagaram-se.") : t("{n} das mil luzes tiveram os mesmos resultados que tu. As outras apagaram-se.", { n: alive })}
            </p>
          )}
          {!session.ended && summary && (
            <p className="notice">
              {rich("Se parares agora, ficas com <b>{now}</b>. Se continuares pelo plano, em 8 de cada 10 casos acabas entre <b>{low}</b> e <b>{high}</b>.", { now: money(now, currency), low: money(summary.low, currency), high: money(summary.high, currency) })}
            </p>
          )}
          <p className="fineprint">{t("Cenários independentes a partir do acerto-base; não prevê o mercado.")}{mode === "binary" ? ` ${t("Payout simulado: {n}%.", { n: BINARY_PAYOUT })}` : ""}</p>
        </>
      )}
    </div>
  );
}
