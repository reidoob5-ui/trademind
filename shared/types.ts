export type Method = "fixed" | "percent" | "soros" | "soros_delta" | "paroli" | "oscar" | "masaniello" | "kelly" | "custom";

export interface TimeWindow {
  start: string;
  end: string;
}

export type TradeMode = "binary" | "forex";

export interface Profile {
  /** Em falta = binárias (comportamento das versões anteriores). */
  mode?: TradeMode;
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
  /** Quantos losses encerram a sessão. Como se contam depende de `stopLossMode`. */
  stopLosses: number;
  /** "total" (por omissão): losses no total da sessão, mesmo não seguidos. "consecutive": só losses seguidos; um win volta a zero e um empate não conta nem interrompe. */
  stopLossMode?: StopLossMode;
  /** Só nas sessões com travão: o limite que o trader definiu no plano, antes de o travão o baixar para 1. */
  planStopLosses?: number;
  /** Só para Soros: quantos níveis de reinvestimento. */
  sorosLevels: number;
  /** Limites opcionais; 0 ou em falta = sem esse limite. */
  maxEntries?: number;
  profitTargetPct?: number;
  /** Perda acumulada máxima por sessão, como % da banca no início dessa sessão. */
  lossLimitPct?: number;
  /** Masaniello: quantos wins em maxEntries entradas, e quanto aceita perder no ciclo (% da banca). */
  masaniello?: { wins: number; maxLossPct: number };
  /** Kelly: taxa de acerto que o trader declara e a fração do Kelly que usa (0.25 ou 0.5). */
  kelly?: { winRatePct: number; fraction: number };
  /** Gestão própria: múltiplos da entrada inicial depois de 1, 2, 3... wins seguidos. Um loss volta sempre à entrada inicial. */
  customSteps?: number[];
  /** 0.5 nas sessões com travão (Masaniello e Kelly). */
  scale?: number;
  /** Horários de operar, sessões por dia e lembretes. */
  windows?: TimeWindow[];
  sessionsPerDay?: number;
  remind?: boolean;
}

export type Outcome = "win" | "loss" | "draw";
export type StopLossMode = "total" | "consecutive";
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
