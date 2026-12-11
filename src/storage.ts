import type { BankEvent } from "../shared/bank";
import type { Session } from "../shared/management";
import type { CheckLog } from "../shared/report";
import type { CheckInAnswers, CheckInResult, Feeling, Profile } from "../shared/types";

/** Dados só neste aparelho, com consentimento, guardados no máximo 90 dias. */
/** Cada conta tem os seus dados no aparelho. */
export const storageKey = (userId?: string) => (userId ? `trademind.v2.${userId}` : "trademind.v2");
export const RECHECK_HOURS = { passed: 2, notToday: 4 };

export interface Day {
  date: string;
  /** Número da sessão no dia (1, 2...). Em falta = 1. */
  n?: number;
  feeling: Feeling;
  session: Session;
  /** Há um resultado à espera de «como te sentes?». */
  askMood: boolean;
  cooldownUntil: number;
  followedPlan: boolean | null;
  startedAt: number;
  note: string;
  /** Sessão trazida do histórico da corretora; não conta para os limites de hoje nem para a sequência. */
  imported?: boolean;
}

export interface Data {
  profile: Profile | null;
  check: { at: number; date: string; feeling: Feeling; result: CheckInResult; note?: string; answers?: CheckInAnswers } | null;
  /** Dia local em que o plano foi criado; após esse dia as regras ficam bloqueadas. */
  planCreatedDate: string | null;
  days: Day[];
  checks: CheckLog[];
  /** O trader aceitou guardar também na conta. */
  cloud: boolean;
  profileAt: number;
  erasedAt: number;
  /** O trader aceitou que as conversas passem pela IA. */
  ai: boolean;
  letter: string;
  letterAt: number;
  /** Acertos manuais da banca entre sessões (depósitos, recargas, perdas fora da app...). */
  bank: BankEvent[];
  /** 365 dias exige conta e escolha explícita; o padrão continua a ser 90 dias. */
  historyDays: 90 | 365;
  historyRetentionAt: number;
  /** Só guardamos o nome; o destinatário é escolhido no diálogo nativo de partilha. */
  trustedContact: { name: string; consentedAt: number } | null;
  trustedContactAt: number;
  dailyCommitment: { date: string; rule: string; at: number } | null;
}

export const EMPTY: Data = { profile: null, check: null, planCreatedDate: null, days: [], checks: [], cloud: false, profileAt: 0, erasedAt: 0, ai: false, letter: "", letterAt: 0, bank: [], historyDays: 90, historyRetentionAt: 0, trustedContact: null, trustedContactAt: 0, dailyCommitment: null };

/** O dia em que a sessão começou. */
export const tradingDay = (d: Pick<Day, "startedAt" | "date">): string => (d.startedAt ? dateKey(new Date(d.startedAt)) : d.date);

export const dayId = (d: Pick<Day, "date" | "n">) => `${d.date}#${d.n ?? 1}`;

/** O dia vira à meia-noite (00:00), na hora do aparelho. */
export const DAY_STARTS_AT_HOUR = 0;

export function dateKey(real = new Date()): string {
  const d = new Date(real.getTime() - DAY_STARTS_AT_HOUR * 3_600_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function prune(data: Data): Data {
  const retentionDays = data.cloud && data.historyDays === 365 ? 365 : 90;
  const cutoff = Date.now() - retentionDays * 86_400_000;
  const oldest = dateKey(new Date(cutoff));
  return { ...data, days: data.days.filter((d) => d.date >= oldest), checks: data.checks.filter((c) => c.date >= oldest), bank: data.bank.filter((e) => e.at >= cutoff) };
}

export function load(key: string): Data {
  try {
    return prune({ ...EMPTY, ...(JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Data>) });
  } catch {
    return EMPTY;
  }
}

export function save(key: string, data: Data): void {
  try {
    localStorage.setItem(key, JSON.stringify(prune(data)));
  } catch {
    /* sem armazenamento: a app continua a funcionar em memória */
  }
}

/** Dias seguidos (com sessão) em que o trader disse que cumpriu o plano. Não depende de lucro. */
export function streak(days: Day[]): number {
  const byDate = new Map<string, boolean | null>();
  for (const d of days.filter((x) => !x.imported)) {
    const prev = byDate.get(d.date);
    byDate.set(d.date, prev === false || d.followedPlan === false ? false : prev === null || d.followedPlan === null ? null : true);
  }
  let n = 0;
  for (const [date, followed] of [...byDate].reverse()) {
    if (followed === true) n++;
    else if (followed === false || date !== dateKey()) break;
  }
  return n;
}
