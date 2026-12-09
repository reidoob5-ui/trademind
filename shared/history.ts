import type { Entry, Session } from "./management.js";
import type { Profile } from "./types.js";

export const MAX_TRADES = 60;

/** Uma linha lida do histórico da corretora. Nada daqui é confiável até o trader confirmar. */
export interface Trade {
  /** "HH:MM", se visível. */
  time?: string;
  /** Valor da entrada, se visível. */
  stake?: number;
  /** Resultado em dinheiro: positivo no win, negativo no loss. */
  pnl: number;
}

const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v.replace(",", "."))) ? Number(v.replace(",", ".")) : null);

/** Valida o que veio da IA (ou da edição do trader): descarta linhas inválidas e limita o tamanho. */
export function sanitizeTrades(raw: unknown): Trade[] {
  if (!Array.isArray(raw)) return [];
  const out: Trade[] = [];
  for (const r of raw.slice(0, MAX_TRADES)) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const pnl = num(o.pnl);
    if (pnl === null || Math.abs(pnl) > 1e9) continue;
    const stake = num(o.stake);
    const time = typeof o.time === "string" && HHMM.test(o.time.trim()) ? o.time.trim().padStart(5, "0") : undefined;
    out.push({ pnl: Math.round(pnl * 100) / 100, ...(stake !== null && stake >= 0 && stake <= 1e9 ? { stake: Math.round(stake * 100) / 100 } : {}), ...(time ? { time } : {}) });
  }
  return out;
}

/** Transforma as linhas confirmadas numa sessão já fechada, marcada como importada. */
export function buildImportedSession(profile: Profile, trades: Trade[], startingBalance: number, date: Date): Session {
  let balance = startingBalance;
  const entries: Entry[] = trades.map((t) => {
    balance = Math.round((balance + t.pnl) * 100) / 100;
    const at = t.time ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), Number(t.time.slice(0, 2)), Number(t.time.slice(3))).getTime() : undefined;
    return { stake: t.stake ?? 0, outcome: t.pnl > 0 ? "win" : t.pnl < 0 ? "loss" : "draw", pnl: t.pnl, balance, source: "screenshot", ...(at ? { at } : {}) };
  });
  return { rules: { ...profile, startingBalance }, entries, ended: "stopped_by_trader" };
}
