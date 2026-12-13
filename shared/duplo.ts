import { balanceOf, createSession, lossesToStop, nextStake, record, type Entry, type Session } from "./management.js";
import { BROKE, MONTH_DAYS, entryCap, fromHere, lightOf, luck, simPayout, simRules, type Ending } from "./night.js";
import { modeOf } from "./modes.js";
import type { Profile, TradeMode } from "./types.js";

/**
 * O Duplo: a Noite 1001 desenhada duas vezes sobre as MESMAS mil sortes. No primeiro céu o trader cumpre o plano;
 * no segundo age como o diário mostra que ele age. A diferença entre os dois é só comportamento.
 * Só hábitos que mexem na banca por contas (subir o valor depois de um loss, passar o stop). Código determinístico, sem IA,
 * e nunca mostra valores de entrada: só percentagens.
 */

/** Hipóteses de produto (guardrail 8): abaixo disto o hábito do trader ainda não se separa da sorte e usa-se o genérico, marcado como tal. */
export const MIN_AFTER_LOSS = 30;
export const MIN_STOPS = 10;
/** Hábito genérico, igual para todos, enquanto os dados do trader não chegam. */
export const GENERIC = { over: 0.5, ratio: 2, stop: 0.5 };
const BEHAVE = 900;

export interface Rate {
  k: number;
  n: number;
  /** Fração observada (0 a 1). */
  p: number;
  lo: number;
  hi: number;
}

/** Intervalo de Wilson a 95%. */
export function wilson(k: number, n: number): { lo: number; hi: number } {
  if (!n) return { lo: 0, hi: 1 };
  const z = 1.96;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { lo: Math.max(0, centre - half), hi: Math.min(1, centre + half) };
}

const rate = (k: number, n: number): Rate => ({ k, n, p: n ? k / n : 0, ...wilson(k, n) });

export interface DayLike {
  session: Session;
  followedPlan: boolean | null;
  imported?: boolean;
}

export interface Measured {
  /** Subir o valor logo a seguir a um loss. */
  over: Rate;
  /** Mediana de quanto sobe (múltiplo do valor de referência). */
  ratio: number;
  /** Continuar depois de o stop loss ter mandado parar. */
  stop: Rate;
  /** Entradas por sessão. */
  entries: { sessions: number; avg: number; p90: number };
}

const decisive = (s: Session): Entry[] => s.entries.filter((e) => e.outcome !== "draw");
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};
/** Mesma definição dos alertas: valor usado acima do planeado logo a seguir a um loss. Sem plano (prints), lê-se na sequência dos valores. */
export const isOver = (stake: number, ref: number) => ref > 0 && stake > ref * 1.01 + 0.005;

export function overAfterLoss(session: Session): { k: number; n: number; ratios: number[] } {
  let k = 0;
  let n = 0;
  const ratios: number[] = [];
  let prev: Entry | undefined;
  for (const e of decisive(session)) {
    if (prev?.outcome === "loss") {
      const ref = e.planned !== undefined && e.planned > 0 ? e.planned : prev.stake;
      if (ref > 0) {
        n++;
        if (isOver(e.stake, ref)) {
          k++;
          ratios.push(e.stake / ref);
        }
      }
    }
    prev = e;
  }
  return { k, n, ratios };
}

/** Chegou ao stop loss e continuou? Nas sessões da app, só se o trader disse que saiu do plano; nos prints, pelas entradas a mais. */
export function stopPassed(day: DayLike): { reached: boolean; passed: boolean } {
  const stop = day.session.rules.stopLosses;
  const mode = day.session.rules.stopLossMode;
  if (day.imported) {
    const list = decisive(day.session);
    for (let i = 0; i < list.length; i++) {
      if (lossesToStop(list.slice(0, i + 1), mode) >= stop) return { reached: true, passed: i < list.length - 1 };
    }
    return { reached: false, passed: false };
  }
  const reached = day.session.ended === "stop_loss" || lossesToStop(decisive(day.session), mode) >= stop;
  return { reached, passed: reached && day.followedPlan === false };
}

export function measure(days: DayLike[], mode?: TradeMode): Measured {
  let k = 0;
  let n = 0;
  const ratios: number[] = [];
  let reached = 0;
  let passed = 0;
  const counts: number[] = [];
  for (const d of mode ? days.filter((x) => modeOf(x.session.rules) === mode) : days) {
    const o = overAfterLoss(d.session);
    k += o.k;
    n += o.n;
    ratios.push(...o.ratios);
    const s = stopPassed(d);
    if (s.reached) reached++;
    if (s.passed) passed++;
    if (decisive(d.session).length) counts.push(decisive(d.session).length);
  }
  const sorted = [...counts].sort((a, b) => a - b);
  return {
    over: rate(k, n),
    ratio: median(ratios),
    stop: rate(passed, reached),
    entries: { sessions: counts.length, avg: counts.length ? counts.reduce((a, b) => a + b, 0) / counts.length : 0, p90: sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(0.9 * sorted.length))] : 0 },
  };
}

export interface Habits {
  over: number;
  ratio: number;
  stop: number;
  /** Cada hábito diz se vem do diário ou ainda é o genérico. */
  personal: { over: boolean; stop: boolean };
}

/** Os hábitos que o Duplo usa. Só liga o pessoal com dados suficientes; antes disso, o genérico (marcado). `fixed` são as correções do trader. */
export function habitsOf(m: Measured, fixed: { over?: number; stop?: number } = {}): Habits {
  const overPersonal = m.over.n >= MIN_AFTER_LOSS;
  const stopPersonal = m.stop.n >= MIN_STOPS;
  return {
    over: fixed.over ?? (overPersonal ? m.over.p : GENERIC.over),
    ratio: Math.min(4, Math.max(1.1, overPersonal && m.ratio > 0 ? m.ratio : GENERIC.ratio)),
    stop: fixed.stop ?? (stopPersonal ? m.stop.p : GENERIC.stop),
    personal: { over: overPersonal, stop: stopPersonal },
  };
}

export const noHabits: Habits = { over: 0, ratio: 1, stop: 0, personal: { over: false, stop: false } };

/** Entradas por sessão do Duplo: o teto do plano, ou mais se o diário mostra que ele costuma fazer mais. */
export const duploCap = (rules: Profile, m: Measured | null): number => Math.max(entryCap(rules), m && m.entries.sessions >= 10 ? m.entries.p90 : 0);

/** Joga a sessão como o Duplo: sobe o valor depois de um loss e passa o stop, com as probabilidades dos hábitos, sobre a mesma sorte. */
export function playDuplo(start: Session, random: () => number, behave: () => number, hitRate: number, cap: number, h: Habits): Session {
  let s = start;
  for (let i = decisive(s).length; i > 0; i--) random();
  const base = Math.floor(s.rules.startingBalance * s.rules.riskPct) / 100;
  let ignore: boolean | null = null;
  while (s.entries.length < cap) {
    if (s.ended) {
      if (s.ended !== "stop_loss") break;
      if (ignore === null) ignore = behave() < h.stop;
      if (!ignore) break;
      s = { ...s, ended: null };
    }
    const bank = balanceOf(s);
    if (bank <= 0) break;
    const plan = nextStake(s) > 0 ? nextStake(s) : base;
    if (plan <= 0) break;
    const last = decisive(s).slice(-1)[0];
    const raise = last?.outcome === "loss" && behave() < h.over;
    const stake = raise ? Math.min(plan * h.ratio, bank) : plan;
    s = record(s, random() * 100 < hitRate ? "win" : "loss", stake !== nextStake(s) ? { stake } : {});
  }
  return s;
}

const end = (start: number, s: Session): Ending => ({ light: lightOf(start, balanceOf(s)), end: balanceOf(s) });

/** Uma noite do Duplo: a mesma sorte da luz `light` que a noite do plano. `drop` = pontos de acerto que se perdem quando perde a cabeça (opcional). */
export function nightDuplo(rules: Profile, hitRate: number, cautious: boolean, light: number, h: Habits, m: Measured | null, drop = 0): Ending {
  const s = playDuplo(createSession(rules, cautious), luck(light), luck(light, 0, BEHAVE), Math.max(0, hitRate - drop), duploCap(rules, m), h);
  return end(rules.startingBalance, s);
}

/** Um mês do Duplo, com a mesma estrutura do mês do plano. */
export function monthDuplo(rules: Profile, hitRate: number, light: number, h: Habits, m: Measured | null, drop = 0): Ending {
  const start = rules.startingBalance;
  const base = createSession(rules, false).rules;
  let bank = start;
  let peak = start;
  for (let day = 0; day < MONTH_DAYS; day++) {
    for (let n = 0; n < (rules.sessionsPerDay ?? 1); n++) {
      const fresh: Session = { rules: { ...base, startingBalance: bank }, entries: [], ended: null };
      const s = playDuplo(fresh, luck(light, day, n), luck(light, day, BEHAVE + n), Math.max(0, hitRate - drop), duploCap(base, m), h);
      bank = balanceOf(s);
      for (const e of s.entries) peak = Math.max(peak, e.balance);
      if (bank <= peak * BROKE) return { light: "broke", end: bank };
      if (s.ended === "stop_loss") break;
    }
  }
  return { light: lightOf(start, bank), end: bank };
}

/** Continua a sessão real como o Duplo: depois deste loss, sobe sempre. */
export function fromHereRaising(session: Session, hitRate: number, light: number, h: Habits): Ending {
  const rules = { ...session.rules, payoutPct: simPayout(modeOf(session.rules), session.rules.payoutPct) };
  const cap = rules.maxEntries || Math.max(entryCap(rules), session.entries.length + 3);
  const s = playDuplo({ ...session, rules }, luck(light), luck(light, 0, BEHAVE), hitRate, cap, { ...h, over: 1 });
  return end(rules.startingBalance, s);
}

export { fromHere, simRules };

/** Que hábito pesa mais: o fim do Duplo com um hábito de cada vez desligado. */
export type HabitKey = "over" | "stop";
export const without = (h: Habits, key: HabitKey): Habits => ({ ...h, [key]: 0 });

/** Quantas entradas de uma sessão seguiram o valor do plano. Sem plano registado, conta como seguida. */
export function adherence(session: Session): { followed: number; total: number } {
  const list = decisive(session);
  const over = list.filter((e) => e.planned !== undefined && e.planned > 0 && isOver(e.stake, e.planned)).length;
  return { followed: list.length - over, total: list.length };
}

/** O Duplo a encolher: subir o valor depois de um loss nos últimos 7 dias contra os 7 anteriores. */
export function shrinking(days: (DayLike & { date: string })[], today: string): { before: Rate; now: Rate } | null {
  const day = (offset: number) => {
    const [y, m, d] = today.split("-").map(Number);
    const t = new Date(y, m - 1, d - offset);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  };
  const a = day(6);
  const b = day(13);
  const sum = (from: string, to: string) => {
    let k = 0;
    let n = 0;
    for (const d of days.filter((x) => !x.imported && x.date >= from && x.date < to)) {
      const o = overAfterLoss(d.session);
      k += o.k;
      n += o.n;
    }
    return rate(k, n);
  };
  const now = sum(a, "9999-12-31");
  const before = sum(b, a);
  return now.n >= 5 && before.n >= 5 ? { before, now } : null;
}

/** O boletim: o que o céu previa contra o que aconteceu, nas últimas sessões. */
export function bulletin(days: DayLike[], hitRate: number, lights = 200, last = 20): { sessions: number; predicted: number; actual: number } | null {
  const list = days.filter((d) => !d.imported && decisive(d.session).length > 0).slice(-last);
  if (list.length < 5) return null;
  let predicted = 0;
  let actual = 0;
  for (const d of list) {
    const r = d.session.rules;
    const rules = simRules(r, r.startingBalance, r.payoutPct);
    let up = 0;
    for (let i = 0; i < lights; i++) {
      const s = createSession(rules, false);
      const played = (function () {
        let x = s;
        const random = luck(i);
        for (let n = 0; n < entryCap(rules) && !x.ended; n++) x = record(x, random() * 100 < hitRate ? "win" : "loss");
        return x;
      })();
      if (balanceOf(played) > r.startingBalance) up++;
    }
    predicted += up / lights;
    if (balanceOf(d.session) > r.startingBalance) actual++;
  }
  return { sessions: list.length, predicted: predicted / list.length, actual: actual / list.length };
}
