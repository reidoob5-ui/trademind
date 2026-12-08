import type { EndReason, MoodTag, Outcome, Profile } from "./types.js";

export const MAX_RISK_PCT = 10;

export interface Entry {
  stake: number;
  outcome: Outcome;
  /** Resultado em dinheiro (negativo no loss). */
  pnl: number;
  balance: number;
  at?: number;
  mood?: { tag: MoodTag; note: string };
}

export interface Session {
  /** Cópia das regras no início: não se mudam a meio. */
  rules: Profile;
  entries: Entry[];
  ended: EndReason | null;
}

const round = (n: number) => Math.round(n * 100) / 100;
const floor = (n: number) => Math.floor(n * 100 + 1e-6) / 100;

export function profileErrors(p: Profile): string[] {
  const errors: string[] = [];
  if (!(p.startingBalance > 0)) errors.push("Indica o valor inicial.");
  if (!(p.riskPct > 0 && p.riskPct <= MAX_RISK_PCT)) errors.push(`A entrada tem de estar entre 0 e ${MAX_RISK_PCT}% da banca.`);
  if (!(p.payoutPct > 0 && p.payoutPct <= 1000)) errors.push("O retorno por win tem de estar entre 1 e 1000%.");
  if (!(Number.isInteger(p.stopWins) && p.stopWins >= 0 && p.stopWins <= 50)) errors.push("Stop win: de 0 (sem limite) a 50.");
  if (!(Number.isInteger(p.stopLosses) && p.stopLosses >= 1 && p.stopLosses <= 10)) errors.push("Tens de parar nalgum número de losses, de 1 a 10.");
  if (!(Number.isInteger(p.maxEntries ?? 0) && (p.maxEntries ?? 0) >= 0)) errors.push("Máximo de entradas inválido.");
  if (!((p.profitTargetPct ?? 0) >= 0)) errors.push("Meta de lucro inválida.");
  if (!((p.lossLimitPct ?? 0) >= 0 && (p.lossLimitPct ?? 0) <= 50)) errors.push("A perda máxima do dia tem de ser até 50% da banca.");
  if (p.method === "soros" && !(Number.isInteger(p.sorosLevels) && p.sorosLevels >= 1 && p.sorosLevels <= 3)) errors.push("Soros: de 1 a 3 níveis.");
  if (!p.setupRules.some((r) => r.trim())) errors.push("Falta dizeres quando é que uma entrada é válida.");
  return errors;
}

/** Com veredicto "travão": metade do valor e só um loss. */
export function createSession(profile: Profile, cautious: boolean): Session {
  const errors = profileErrors(profile);
  if (errors.length) throw new Error(errors[0]);
  const rules = cautious ? { ...profile, riskPct: profile.riskPct / 2, stopLosses: 1 } : { ...profile };
  return { rules, entries: [], ended: null };
}

export function balanceOf(s: Session): number {
  return s.entries.length ? s.entries[s.entries.length - 1].balance : s.rules.startingBalance;
}

export function countOf(s: Session, outcome: Outcome): number {
  return s.entries.filter((e) => e.outcome === outcome).length;
}

/** Valor da próxima entrada. Nunca aumenta por causa de um loss (sem martingale) nem passa o que ainda se pode perder hoje. */
export function nextStake(s: Session): number {
  const stake = plannedStake(s);
  const limit = s.rules.lossLimitPct ?? 0;
  if (!limit) return stake;
  const left = floor((s.rules.startingBalance * limit) / 100 - (s.rules.startingBalance - balanceOf(s)));
  return Math.max(0, Math.min(stake, left));
}

function plannedStake(s: Session): number {
  const { rules } = s;
  const balance = balanceOf(s);
  const base = floor((rules.startingBalance * rules.riskPct) / 100);
  if (rules.method === "percent") return Math.min(floor((balance * rules.riskPct) / 100), balance);
  if (rules.method === "fixed") return Math.min(base, balance);

  // Soros: depois de um win, a base mais o lucro anterior, até N níveis. Um loss volta à base.
  let level = 0;
  let stake = base;
  for (const e of s.entries) {
    if (e.outcome === "draw") continue;
    if (e.outcome === "win" && level < rules.sorosLevels) {
      level++;
      stake = round(e.stake + e.pnl);
    } else {
      level = 0;
      stake = base;
    }
  }
  return Math.min(stake, balance);
}

export function record(s: Session, outcome: Outcome): Session {
  if (s.ended) throw new Error("A sessão já está fechada.");
  const stake = nextStake(s);
  const pnl = outcome === "win" ? round((stake * s.rules.payoutPct) / 100) : outcome === "loss" ? -stake : 0;
  const balance = round(balanceOf(s) + pnl);
  const next: Session = { ...s, entries: [...s.entries, { stake, outcome, pnl, balance, at: Date.now() }] };
  const { maxEntries = 0, profitTargetPct = 0, lossLimitPct = 0, startingBalance } = s.rules;
  const change = ((balance - startingBalance) / startingBalance) * 100;
  if (countOf(next, "loss") >= s.rules.stopLosses || (lossLimitPct && change <= -lossLimitPct + 1e-9)) next.ended = "stop_loss";
  else if ((s.rules.stopWins && countOf(next, "win") >= s.rules.stopWins) || (profitTargetPct && change >= profitTargetPct - 1e-9)) next.ended = "stop_win";
  else if (maxEntries && next.entries.length >= maxEntries) next.ended = "max_entries";
  else if (nextStake(next) <= 0) next.ended = "no_funds";
  return next;
}

/** Taxa de acerto necessária só para não perder dinheiro. */
export function breakEvenRate(payoutPct: number): number {
  return Math.round((100 / (100 + payoutPct)) * 1000) / 10;
}
