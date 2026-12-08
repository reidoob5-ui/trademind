import type { Session } from "../shared/management";
import type { CheckLog } from "../shared/report";
import type { CheckInResult, Feeling, Profile } from "../shared/types";

/** Dados só neste aparelho, com consentimento, guardados no máximo 90 dias. */
/** Cada conta tem os seus dados no aparelho. */
export const storageKey = (userId?: string) => (userId ? `trademind.v2.${userId}` : "trademind.v2");
const RETENTION_DAYS = 90;
export const RECHECK_HOURS = { passed: 2, notToday: 4 };

export interface Day {
  date: string;
  feeling: Feeling;
  session: Session;
  entryOpen: boolean;
  cooldownUntil: number;
  followedPlan: boolean | null;
  note: string;
}

export interface Data {
  profile: Profile | null;
  check: { at: number; date: string; feeling: Feeling; result: CheckInResult } | null;
  days: Day[];
  checks: CheckLog[];
}

export const EMPTY: Data = { profile: null, check: null, days: [], checks: [] };

export function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function load(key: string): Data {
  try {
    const data = { ...EMPTY, ...(JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Data>) };
    const oldest = dateKey(new Date(Date.now() - RETENTION_DAYS * 86_400_000));
    return { ...data, days: data.days.filter((d) => d.date >= oldest), checks: data.checks.filter((c) => c.date >= oldest) };
  } catch {
    return EMPTY;
  }
}

export function save(key: string, data: Data): void {
  try {
    if (data === EMPTY) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(data));
  } catch {
    /* sem armazenamento: a app continua a funcionar em memória */
  }
}

/** Dias seguidos (com sessão) em que o trader disse que cumpriu o plano. Não depende de lucro. */
export function streak(days: Day[]): number {
  let n = 0;
  for (const d of [...days].reverse()) {
    if (d.followedPlan === true) n++;
    else if (d.followedPlan === false || d.date !== dateKey()) break;
  }
  return n;
}
