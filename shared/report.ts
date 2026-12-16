import { FEELINGS } from "./checkin.js";
import { balanceOf, countOf, type Session } from "./management.js";
import { t, tx } from "./t.js";
import type { Area, Feeling, Verdict } from "./types.js";

export const AREAS: Record<Area, string> = { body: tx("Sono e corpo"), emotion: tx("Emoção"), life: tx("Problemas da vida"), impulse: tx("Impulso"), money: tx("Pressão do dinheiro") };
export const VERDICTS: Record<Verdict, string> = { ready: tx("Podes operar"), caution: tx("Com travão"), not_today: tx("Hoje não") };

export interface CheckLog {
  at: number;
  date: string;
  feeling: Feeling;
  verdict: Verdict;
  areas: Record<Area, number>;
}

export interface DayLog {
  date: string;
  feeling: Feeling;
  session: Session;
  followedPlan: boolean | null;
  note: string;
}

/** Quantos check-ins tiveram cada área com pressão relevante (2 ou mais). */
export function frequentAlerts(checks: CheckLog[]): [Area, number][] {
  return (Object.keys(AREAS) as Area[])
    .map((a): [Area, number] => [a, checks.filter((c) => c.areas[a] >= 2).length])
    .filter(([, n]) => n > 0)
    .sort((x, y) => y[1] - x[1]);
}

export function weekly(checks: CheckLog[], days: DayLog[], since: string) {
  const c = checks.filter((x) => x.date >= since);
  const d = days.filter((x) => x.date >= since);
  return {
    checks: c.length,
    refused: c.filter((x) => x.verdict === "not_today").length,
    sessions: d.length,
    followed: d.filter((x) => x.followedPlan === true).length,
    broke: d.filter((x) => x.followedPlan === false).length,
    stoppedByLoss: d.filter((x) => x.session.ended === "stop_loss").length,
    top: frequentAlerts(c)[0]?.[0] ?? null,
  };
}

/** Texto livre que começa por =, +, - ou @ seria lido como fórmula numa folha de cálculo. */
const cell = (v: string | number) => {
  const text = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return `"${text.replace(/"/g, '""')}"`;
};

export function toCsv(checks: CheckLog[], days: DayLog[]): string {
  const rows: (string | number)[][] = [["tipo", "data", "sentimento", "veredicto", "entradas", "wins", "losses", "resultado", "moeda", "cumpriu_plano", "nota"]];
  for (const c of checks) rows.push([t("check-in"), c.date, t(FEELINGS[c.feeling]), t(VERDICTS[c.verdict]), "", "", "", "", "", "", ""]);
  for (const d of days) {
    const s = d.session;
    rows.push([t("sessão"), d.date, t(FEELINGS[d.feeling]), "", s.entries.length, countOf(s, "win"), countOf(s, "loss"), Math.round((balanceOf(s) - s.rules.startingBalance) * 100) / 100, s.rules.currency, d.followedPlan === null ? "" : d.followedPlan ? t("sim") : t("não"), d.note]);
  }
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
