import { balanceOf, breakEvenRate, createSession, nextStake, normalize, record, type Session } from "./management.js";
import { MODES, modeOf } from "./modes.js";
import type { Profile, TradeMode } from "./types.js";

/**
 * Noite 1001: mil formas possíveis de uma sessão (ou de um mês) acabar com as regras do trader.
 * Usa o mesmo motor das sessões reais (`record`), por isso a gestão simulada é a gestão que ele segue.
 * Não prevê o mercado: cada operação é um sorteio independente com a taxa de acerto indicada.
 */
export const NIGHTS = 1000;
export const MONTH_DAYS = 20;
/** Nas simulações de opções binárias o payout é sempre este. As sessões reais usam o que o trader escreve. */
export const BINARY_PAYOUT = 85;
/** Com menos entradas do que isto, o acerto do diário ainda não se separa da sorte. */
export const MIN_ENTRIES = 100;
const SEED = 1001;
/** O mesmo critério de "banca quebrada" de `bank.ts`: sobra 20% ou menos do ponto mais alto. */
export const BROKE = 0.2;

export type Light = "up" | "down" | "even" | "broke";
export interface Ending {
  light: Light;
  end: number;
}

export const simPayout = (mode: TradeMode, traderPayout: number): number => (mode === "binary" ? BINARY_PAYOUT : traderPayout);

/** Acerto de quem entra à sorte: 50% nas binárias; no forex, as vezes em que o alvo chega antes do stop. */
export const luckRate = (mode: TradeMode, payoutPct: number): number => (mode === "binary" ? 50 : breakEvenRate(payoutPct));

/** Quantas entradas se simulam, no máximo, numa sessão. */
export const entryCap = (p: Profile): number => p.maxEntries || MODES[modeOf(p)].overtrade;

/** As regras do trader aplicadas à banca indicada. `riskPct` serve para experimentar; não muda o plano. */
export function simRules(profile: Profile, balance: number, traderPayout: number, riskPct = profile.riskPct): Profile {
  return normalize({ ...profile, startingBalance: balance, payoutPct: simPayout(modeOf(profile), traderPayout), riskPct });
}

/** A sorte de uma luz é sempre a mesma: mudar as regras não muda a sorte, só o que ela faz à banca. */
export function luck(light: number, day = 0, session = 0): () => number {
  let a = SEED;
  for (const k of [light, day, session]) a = Math.imul(a ^ (k + 0x9e3779b9), 0x85ebca6b) ^ (a >>> 13);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const decisive = (s: Session) => s.entries.filter((e) => e.outcome !== "draw");

/** Joga a sessão até as regras a fecharem (ou até `cap` entradas). */
export function play(start: Session, random: () => number, rate: number, cap: number): Session {
  let s = start;
  // Salta os sorteios das entradas que já existem, para a luz continuar a ser a mesma sorte.
  for (let i = decisive(s).length; i > 0; i--) random();
  if (!s.ended && nextStake(s) <= 0) return s;
  for (let n = s.entries.length; n < cap && !s.ended; n++) s = record(s, random() * 100 < rate ? "win" : "loss");
  return s;
}

export const lightOf = (start: number, end: number): Light => (end <= start * BROKE ? "broke" : end > start ? "up" : end < start ? "down" : "even");
const ending = (start: number, s: Session): Ending => ({ light: lightOf(start, balanceOf(s)), end: balanceOf(s) });

/** Uma noite possível. */
export function night(rules: Profile, rate: number, cautious: boolean, light: number): Ending {
  return ending(rules.startingBalance, play(createSession(rules, cautious), luck(light), rate, entryCap(rules)));
}

/**
 * Só para o aviso do mês: quem larga a gestão e sobe o valor para recuperar cada loss, sem stop.
 * Nunca é uma gestão que se possa escolher e os valores nunca são mostrados (guardrail 11).
 */
function recovering(session: Session, random: () => number, rate: number): Session {
  const rules: Profile = { ...session.rules, method: "fixed", stopLosses: Infinity, lossLimitPct: 0 };
  const back = rules.payoutPct / 100;
  const base = Math.floor(rules.startingBalance * rules.riskPct) / 100;
  let s: Session = { rules, entries: [], ended: null };
  let lost = 0;
  if (nextStake(s) <= 0) return s;
  for (let n = 0; n < entryCap(rules) && !s.ended; n++) {
    s = record(s, random() * 100 < rate ? "win" : "loss", lost ? { stake: (lost + base * back) / back } : {});
    const e = s.entries[s.entries.length - 1];
    lost = e.outcome === "loss" ? lost + e.stake : 0;
  }
  return s;
}

/** Um mês possível: 20 dias, até `sessionsPerDay` sessões, e um stop loss fecha o dia (guardrail 12). */
export function month(rules: Profile, rate: number, light: number, recover = false): Ending {
  const start = rules.startingBalance;
  const base = createSession(rules, false).rules;
  let bank = start;
  let peak = start;
  for (let day = 0; day < MONTH_DAYS; day++) {
    for (let n = 0; n < (rules.sessionsPerDay ?? 1); n++) {
      const fresh: Session = { rules: { ...base, startingBalance: bank }, entries: [], ended: null };
      const s = recover ? recovering(fresh, luck(light, day, n), rate) : play(fresh, luck(light, day, n), rate, entryCap(base));
      bank = balanceOf(s);
      for (const e of s.entries) peak = Math.max(peak, e.balance);
      if (bank <= peak * BROKE) return { light: "broke", end: bank };
      if (s.ended === "stop_loss" && !recover) break;
    }
  }
  return { light: lightOf(start, bank), end: bank };
}

/** Esta luz teve, resultado a resultado, a mesma sorte que o trader já teve na sessão? */
export function stillMatches(session: Session, rate: number, light: number): boolean {
  const random = luck(light);
  return decisive(session).every((e) => random() * 100 < rate === (e.outcome === "win"));
}

/** Continua a sessão real a partir de onde está (com os desvios que já houve), seguindo o plano daí em diante. */
export function fromHere(session: Session, rate: number, light: number): Ending {
  const rules = { ...session.rules, payoutPct: simPayout(modeOf(session.rules), session.rules.payoutPct) };
  const cap = rules.maxEntries || Math.max(entryCap(rules), session.entries.length + 3);
  return ending(rules.startingBalance, play({ ...session, rules }, luck(light), rate, cap));
}

export interface Summary {
  total: number;
  up: number;
  down: number;
  even: number;
  broke: number;
  /** Banca no fim: a típica, e os limites das 10% piores e das 10% melhores. */
  median: number;
  low: number;
  high: number;
}

export function summarize(list: Ending[]): Summary {
  const ends = list.map((e) => e.end).sort((a, b) => a - b);
  const at = (q: number) => ends[Math.min(ends.length - 1, Math.floor(q * ends.length))] ?? 0;
  const count = (light: Light) => list.filter((e) => e.light === light).length;
  return { total: list.length, up: count("up"), down: count("down"), even: count("even"), broke: count("broke"), median: at(0.5), low: at(0.1), high: at(0.9) };
}

export interface Observed {
  wins: number;
  total: number;
}

/** Acerto real no diário, só nas sessões do mesmo modo. Empates não contam. */
export function observed(days: { session: Session }[], mode: TradeMode): Observed {
  const entries = days.filter((d) => modeOf(d.session.rules) === mode).flatMap((d) => decisive(d.session));
  return { wins: entries.filter((e) => e.outcome === "win").length, total: entries.length };
}

/** Ponto de partida da simulação: o acerto do diário quando já há entradas suficientes; antes disso, a sorte. */
export function startingRate(o: Observed, mode: TradeMode, payoutPct: number): number {
  return o.total >= MIN_ENTRIES ? Math.round((o.wins / o.total) * 1000) / 10 : luckRate(mode, payoutPct);
}

/** Wilson a 95%: descreve a incerteza da taxa observada, não uma previsão do mercado. */
export function hitRateInterval(wins: number, total: number): { low: number; high: number } | null {
  if (!total) return null;
  const z = 1.96;
  const p = wins / total;
  const d = 1 + (z * z) / total;
  const centre = (p + (z * z) / (2 * total)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / d;
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

export type Truth = "few" | "above" | "below" | "unclear";

/** Compara o acerto do diário com o necessário para empatar, com margem de 95% (intervalo de Wilson). */
export function truth({ wins, total }: Observed, breakEven: number): Truth {
  if (total < MIN_ENTRIES) return "few";
  const interval = hitRateInterval(wins, total)!;
  if (interval.low * 100 > breakEven) return "above";
  if (interval.high * 100 < breakEven) return "below";
  return "unclear";
}

/** O acerto a simular para este trader, neste modo, com o que o diário dele já mostra. */
export const rateFor = (days: { session: Session }[], mode: TradeMode, traderPayout: number): number => startingRate(observed(days, mode), mode, simPayout(mode, traderPayout));
