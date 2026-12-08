export type Method = "fixed" | "percent" | "soros";

export interface Profile {
  strategy: "price_action" | "volume_profile" | "indicators";
  indicators: string;
  /** Regras do setup, uma por linha. O trader confirma-as antes de cada entrada. */
  setupRules: string[];
  method: Method;
  currency: string;
  startingBalance: number;
  /** Valor de cada entrada, em % da banca. */
  riskPct: number;
  /** Retorno quando ganha, em % do valor arriscado (80 = binárias a 80%; 200 = risco:retorno 1:2). */
  payoutPct: number;
  stopWins: number;
  stopLosses: number;
  /** Só para Soros: quantos níveis de reinvestimento. */
  sorosLevels: number;
  /** Limites opcionais; 0 ou em falta = sem esse limite. */
  maxEntries?: number;
  profitTargetPct?: number;
  lossLimitPct?: number;
}

export type Outcome = "win" | "loss" | "draw";
export type EndReason = "stop_win" | "stop_loss" | "stopped_by_trader" | "no_funds" | "max_entries" | "protected";
export type MoodTag = "calm" | "confident" | "anxious" | "angry" | "recover" | "euphoric" | "doubt";

export type ProblemKey = "money" | "family" | "health" | "work" | "grief" | "recent_losses";
export interface ProblemAnswer {
  key: ProblemKey;
  presence: 0 | 1 | 2;
  ownership: 0 | 1 | 2;
  money: "none" | "later" | "urgent";
}
export type Feeling = "calm" | "anxious" | "angry" | "euphoric" | "sad" | "tired" | "hopeless";

export interface CheckInAnswers {
  sleep: "under4" | "4to6" | "over6";
  substance: boolean;
  feeling: Feeling;
  problems: ProblemAnswer[];
  noSetup: "close" | "wait" | "force";
  firstLoss: "accept" | "annoyed" | "recover";
  capital: "spare" | "needed" | "borrowed";
  target: "none" | "wish" | "must";
}

export type Verdict = "ready" | "caution" | "not_today";
export type Area = "body" | "emotion" | "life" | "impulse" | "money";
export interface CheckInResult {
  verdict: Verdict;
  label: string;
  message: string;
  reasons: string[];
  blocked: boolean;
  needsSupport: boolean;
  /** Pressão por área; um bloqueador conta 3. */
  areas: Record<Area, number>;
  methodologyVersion: string;
}
