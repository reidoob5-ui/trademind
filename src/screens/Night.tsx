import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { expectedBank, type BankEvent } from "../../shared/bank";
import { METHODS, balanceOf, breakEvenRate, kellyFraction, profileErrors, type Session } from "../../shared/management";
import { MODES, maxRiskOf, modeOf } from "../../shared/modes";
import { BINARY_PAYOUT, MIN_ENTRIES, MONTH_DAYS, NIGHTS, entryCap, fromHere, hitRateInterval, lightOf, month, night, observed, simPayout, simRules, startingRate, stillMatches, summarize, truth, type Observed, type Truth } from "../../shared/night";
import type { Profile } from "../../shared/types";
import { methodText } from "../../shared/setup";
import { dateKey, type Day } from "../storage";
import { Counts, Sky, money, pct, share, useLights } from "./Sky";
import { DuploSky, SkySelector, type Sees } from "./Duplo";
import { lossLimitText } from "../../shared/setup";

const stopsText = (p: Profile) =>
  [lossLimitText(p.stopLosses, p.stopLossMode), p.stopWins ? `${p.stopWins} wins` : "", p.profitTargetPct ? `meta de lucro de ${p.profitTargetPct}% da banca inicial` : "", p.lossLimitPct ? `perda acumulada de ${p.lossLimitPct}% da banca inicial desta sessão` : "", p.maxEntries ? `${p.maxEntries} entradas` : ""].filter(Boolean).join(" ou ");

const TRUTH: Record<Truth, (diary: string) => string> = {
  few: (d) => (d ? `O teu diário mostra ${d}. Ainda é cedo para saber se é método ou sorte.` : "Ainda não tens entradas no diário. Cada sessão que registas aproxima-te desta resposta."),
  above: (d) => `O teu diário mostra ${d}, acima do necessário para empatar. É um bom sinal, não é uma garantia.`,
  below: (d) => `O teu diário mostra ${d}, abaixo do necessário para empatar. Com dinheiro real, ainda não: volta à conta demo e revê o setup.`,
  unclear: (d) => `O teu diário mostra ${d}. Ainda não dá para dizer se está acima ou abaixo do necessário: pode ser sorte.`,
};

const describe = (what: string, s: ReturnType<typeof summarize> | null) =>
  s ? `Mil ${what} possíveis: ${share(s.up, s.total)} acabam a ganhar, ${share(s.down, s.total)} a perder e ${share(s.broke, s.total)} com a banca quebrada.` : "A acender o céu";

type Scenario = "base" | "prudent" | "custom";
type Commitment = { date: string; rule: string; at: number } | null;

function SimulationBasis({ days, mode, history, rate, baseRate, scenario }: { days: Day[]; mode: "binary" | "forex"; history: Observed; rate: number; baseRate: number; scenario: Scenario }) {
  const interval = hitRateInterval(history.wins, history.total);
  const sampleDays = days.filter((d) => modeOf(d.session.rules) === mode && d.session.entries.some((e) => e.outcome !== "draw"));
  const dates = sampleDays.map((d) => d.date).sort();
  const period = dates.length ? `${dates[0].split("-").reverse().join("/")}–${dates[dates.length - 1].split("-").reverse().join("/")}` : "sem operações registadas";
  const usedHistory = history.total >= MIN_ENTRIES;
  const title = scenario === "custom" ? "HIPÓTESE ESCOLHIDA POR TI" : scenario === "prudent" ? "CENÁRIO PRUDENTE · AMOSTRA" : usedHistory ? "BASEADO NO TEU DIÁRIO" : "BASE PROVISÓRIA · SEM AMOSTRA SUFICIENTE";
  const observedRate = history.total ? pct((history.wins / history.total) * 100) : "—";
  const intervalText = interval ? `${pct(interval.low * 100)} a ${pct(interval.high * 100)}` : "";
  const imported = sampleDays.filter((d) => d.imported).reduce((n, d) => n + d.session.entries.filter((e) => e.outcome !== "draw").length, 0);

  return (
    <div className={`simulation-basis ${scenario === "custom" ? "custom" : ""}`} aria-live="polite">
      <div className="basis-kicker">{title}</div>
      {scenario === "custom" ? (
        <p>O céu usa <b>{pct(rate)}</b>, uma hipótese que escolheste — não a taxa medida no teu diário.</p>
      ) : scenario === "prudent" && interval ? (
        <p>Usa o limite inferior da faixa estatística de 95% (<b>{pct(rate)}</b>) para testar um cenário cauteloso. Não é uma previsão.</p>
      ) : usedHistory ? (
        <p>Usa o teu resultado observado: <b>{history.wins} wins em {history.total} operações decisivas ({observedRate})</b>, no modo {MODES[mode].label.toLowerCase()}. Empates não contam.</p>
      ) : (
        <p>Ainda não usa o teu acerto: tens <b>{history.total} de {MIN_ENTRIES} operações decisivas</b>. Para já, parte de {pct(baseRate)} como hipótese de referência, não como resultado teu.</p>
      )}
      <p className="small">
        {period}{imported ? ` · inclui ${imported} operações importadas e confirmadas` : ""}
        {usedHistory && scenario === "base" && interval ? ` · faixa estatística de 95%: ${intervalText}; os cenários usam a taxa central de ${observedRate}` : ""}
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
      <div className="basis-kicker">DA SIMULAÇÃO À TUA PRÓXIMA ESCOLHA</div>
      {todayCommitment && !editing ? (
        <>
          <p>Hoje, a regra que escolheste proteger é:</p>
          <strong>{todayCommitment.rule}</strong>
          <button type="button" className="inline-link" onClick={() => setEditing(true)}>Mudar compromisso</button>
        </>
      ) : (
        <>
          <p>Escolhe uma regra do teu setup para levares contigo para a sessão. Sem promessas de lucro: só um compromisso de processo.</p>
          <label className="field">
            <span>Hoje vou proteger esta regra</span>
            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
              {rules.setupRules.map((rule) => <option key={rule} value={rule}>{rule}</option>)}
            </select>
          </label>
          <button type="button" className="nav-button" disabled={!selected} onClick={() => { onCommit(selected); setEditing(false); }}>Assumir este compromisso</button>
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
  const error = rules ? (profileErrors(rules)[0] ?? "") : "Escreve a tua banca para acender o céu.";
  const usable = error ? null : rules;
  const make = useMemo(() => (usable ? (i: number) => (view === "month" ? month(usable, rate, i) : night(usable, rate, false, i)) : null), [usable, rate, view]);
  const makeRecovering = useMemo(() => (usable && view === "month" ? (i: number) => month(usable, rate, i, true) : null), [usable, rate, view]);
  const sky = useLights(make);
  const recovering = useLights(makeRecovering);
  const summary = sky.ready ? summarize(sky.lights) : null;

  const breakEven = breakEvenRate(payout);
  const verdict = truth(history, breakEven);
  const diary = history.total ? `${pct((history.wins / history.total) * 100)} de acerto em ${history.total} ${history.total === 1 ? "entrada" : "entradas"}` : "";
  const perDay = profile.sessionsPerDay ?? 1;
  const payoutText = mode === "binary" ? `payout de ${BINARY_PAYOUT}%` : `alvo médio de ${payout}% do risco`;

  return (
    <section className="panel night">
      <div className="section-kicker">NOITE 1001</div>
      <h2>Mil noites antes da tua</h2>
      <p className="lead">Cada luz é um cenário simulado — não uma noite real nem uma previsão. As mil sequências usam as regras e o acerto indicados abaixo; ao mudar as escolhas, comparamos o mesmo conjunto de sortes.</p>
      <div className="chips" role="group" aria-label="O que simular">
        <button type="button" aria-pressed={view === "night"} onClick={() => setView("night")}>Uma noite</button>
        <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")}>Um mês ({MONTH_DAYS} dias)</button>
      </div>
      <p className="small">{MODES[mode].label} · {payoutText} · {usable ? methodText(usable) : METHODS[profile.method].label}{usable ? ` · para com ${stopsText(usable)}` : ""}</p>

      <label className="field">
        <span>Banca ({profile.currency})</span>
        <input type="number" inputMode="decimal" min={0} value={bankText} onChange={(e) => setBankText(e.target.value)} />
      </label>
      {profile.method === "kelly" || profile.method === "masaniello" ? (
        <p className="small">No {METHODS[profile.method].label}, quem calcula o valor de cada entrada é a gestão.</p>
      ) : (
        <label className="field">
          <span>Entrada inicial: {pct(risk)}{balance > 0 ? ` (${money((balance * risk) / 100, profile.currency)})` : ""}</span>
          <input type="range" min={0.1} max={maxRiskOf(profile)} step={0.1} value={risk} onChange={(e) => setRisk(Number(e.target.value))} />
        </label>
      )}
      <label className="field">
        <span>Acerto simulado: {pct(rate)}</span>
        <div className="chips scenario-choices" role="group" aria-label="Base do acerto simulado">
          <button type="button" aria-pressed={scenario === "base"} onClick={() => setScenario("base")}>Base</button>
          <button type="button" disabled={!interval || history.total < MIN_ENTRIES} aria-pressed={scenario === "prudent"} onClick={() => setScenario("prudent")}>Prudente · faixa 95%</button>
          <button type="button" aria-pressed={scenario === "custom"} onClick={() => { setGuess(initial); setScenario("custom"); }}>E se…</button>
        </div>
        <input aria-label="Taxa de acerto da simulação" type="range" min={rateMin} max={rateMax} step={0.1} value={rate} onChange={(e) => { setGuess(Number(e.target.value)); setScenario("custom"); }} />
      </label>
      <SimulationBasis days={days} mode={mode} history={history} rate={rate} baseRate={initial} scenario={scenario} />
      {scenario !== "base" && <button type="button" className="inline-link" onClick={() => setScenario("base")}>Voltar à base</button>}
      {risk !== profile.riskPct && <p className="small">Estás só a experimentar: o teu plano continua com {pct(profile.riskPct)}.</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {duplo ? <SkySelector value={sees} onChange={setSees} /> : <p className="small">O Céu Duplo (o segundo céu, com os teus hábitos) está no plano Premium.</p>}
      {sees !== "duplo" && (
        <>
          {sees === "both" && <h3>O céu do plano</h3>}
          <Sky lights={sky.lights} own="waiting" label={describe(view === "month" ? "meses" : "noites", summary)} />
          <Counts summary={summary} currency={profile.currency} />
        </>
      )}
      <DisciplineCommitment rules={profile} today={today} commitment={commitment} onCommit={onCommitment} />
      {sees !== "plan" && <DuploSky profile={profile} rules={usable} rate={rate} view={view} plan={summary} days={days} showPlanSummary />}
      {sees !== "duplo" && summary && <p className="small">Em 8 de cada 10 casos acabas entre {money(summary.low, profile.currency)} e {money(summary.high, profile.currency)}.</p>}
      {sees !== "duplo" && view === "month" && summary && recovering.ready && (
        <p className="notice risk">
          E se subisses o valor para recuperar cada loss? Com as mesmas mil sortes, a banca quebrava em <b>{share(summarize(recovering.lights).broke, NIGHTS)}</b> dos meses. Seguindo o teu plano, em <b>{share(summary.broke, summary.total)}</b>.
        </p>
      )}

      <h3>O último véu</h3>
      <p className="small">Com {payoutText}, precisas de acertar mais de {pct(breakEven)} só para não perder.</p>
      <p className={verdict === "below" ? "notice risk" : "notice"}>{TRUTH[verdict](diary)}</p>

      <p className="fineprint">
        Não prevê o mercado nem promete lucro. Cada operação é um sorteio independente com o acerto simulado{mode === "forex" ? "; ganha o teu alvo ou perde o risco, sem spread nem comissões" : ""}. Cada sessão tem no máximo {entryCap(usable ?? profile)} entradas{view === "month" ? `; o mês tem ${MONTH_DAYS} dias com ${perDay} ${perDay === 1 ? "sessão" : "sessões"} por dia, e um stop loss fecha o dia` : ""}.
      </p>
    </section>
  );
}

function Opener({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: string }) {
  return (
    <button type="button" className="night-open" aria-expanded={open} onClick={onToggle}>
      <Sparkles size={15} aria-hidden="true" />
      {open ? "Fechar o céu" : children}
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
      <Opener open={open} onToggle={() => setOpen((v) => !v)}>Ver as mil noites antes de abrir</Opener>
      {open &&
        (!(balance > 0) ? (
          <p className="small">Escreve a banca de agora para acender o céu.</p>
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
              Acerto simulado: {pct(rate)}.{mode === "binary" ? ` Payout de ${BINARY_PAYOUT}% na simulação${payout > 0 && payout !== BINARY_PAYOUT ? ` (a sessão usa os ${payout}% que escreveste)` : ""}.` : ""}{cautious ? " Com o travão de hoje: metade do valor e um só loss." : ""}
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
    return <p className="small">Com payout de {BINARY_PAYOUT}% e o acerto que declaraste, o Kelly mandaria não operar: não há céu para simular.</p>;

  return (
    <div className="night-box">
      <Opener open={open} onToggle={() => setOpen((v) => !v)}>{session.ended ? "Ver a tua noite entre as mil" : "Ver o meu céu agora"}</Opener>
      {open && (
        <>
          <SimulationBasis days={days} mode={mode} history={history} rate={p} baseRate={baseRate} scenario="base" />
          <Sky lights={sky.lights} faded={sky.lights.map((l) => !l.alive)} own={played ? lightOf(session.rules.startingBalance, now) : "waiting"} label={sky.ready ? `${alive} das mil noites têm os mesmos resultados que tu.` : "A acender o céu"} />
          {sky.ready && (
            <p className="lead center">
              {!played ? "As mil ainda são possíveis. Cada resultado apaga as que já não podem acontecer." : alive === 0 ? "Já nenhuma das mil é igual à tua. Esta é só tua: a 1001.ª." : `${alive} das mil ${alive === 1 ? "luzes teve" : "luzes tiveram"} os mesmos resultados que tu. As outras apagaram-se.`}
            </p>
          )}
          {!session.ended && summary && (
            <p className="notice">
              Se parares agora, ficas com <b>{money(now, currency)}</b>. Se continuares pelo plano, em 8 de cada 10 casos acabas entre <b>{money(summary.low, currency)}</b> e <b>{money(summary.high, currency)}</b>.
            </p>
          )}
          <p className="fineprint">Cenários independentes a partir do acerto-base; não prevê o mercado.{mode === "binary" ? ` Payout simulado: ${BINARY_PAYOUT}%.` : ""}</p>
        </>
      )}
    </div>
  );
}
