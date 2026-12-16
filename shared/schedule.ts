import { t } from "./t.js";
import type { TimeWindow } from "./types.js";

export const MAX_WINDOWS = 4;
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const pad = (n: number) => String(n).padStart(2, "0");

/** Entende «14h às 16h30», «09:00 - 11:00», «das 8 às 10». */
export function parseWindow(text: string): TimeWindow | null {
  const m = text.toLowerCase().match(/(\d{1,2})\s*(?:[:h]\s*(\d{2}))?\s*h?\s*(?:às|as|a|até|ate|-|–|—)\s*(\d{1,2})\s*(?:[:h]\s*(\d{2}))?/);
  if (!m) return null;
  const w = { start: `${pad(Number(m[1]))}:${m[2] ?? "00"}`, end: `${pad(Number(m[3]))}:${m[4] ?? "00"}` };
  return windowsErrors([w]).length ? null : w;
}

export function windowsErrors(ws: TimeWindow[]): string[] {
  if (ws.length > MAX_WINDOWS) return [t("No máximo {max} horários.", { max: MAX_WINDOWS })];
  if (ws.some((w) => !HHMM.test(w.start) || !HHMM.test(w.end))) return [t("Hora inválida.")];
  if (ws.some((w) => toMin(w.end) <= toMin(w.start))) return [t("Cada horário tem de acabar depois de começar.")];
  const sorted = [...ws].sort((a, b) => toMin(a.start) - toMin(b.start));
  if (sorted.some((w, i) => i > 0 && toMin(w.start) < toMin(sorted[i - 1].end))) return [t("Os horários não se podem sobrepor.")];
  return [];
}

export const label = (w: TimeWindow) => t("{start} às {end}", { start: w.start, end: w.end });
const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** O horário a decorrer agora ou o próximo de hoje. */
export function current(ws: TimeWindow[], now: Date): { window: TimeWindow; active: boolean } | null {
  const m = minutesOf(now);
  const sorted = [...ws].sort((a, b) => toMin(a.start) - toMin(b.start));
  const active = sorted.find((w) => toMin(w.start) <= m && m < toMin(w.end));
  if (active) return { window: active, active: true };
  const next = sorted.find((w) => toMin(w.start) > m);
  return next ? { window: next, active: false } : null;
}

/** Está dentro de um dos horários de trader? Sem horários definidos, não há restrição. */
export function inside(ws: TimeWindow[] | undefined, now: Date): boolean {
  if (!ws?.length) return true;
  const m = minutesOf(now);
  return ws.some((w) => toMin(w.start) <= m && m < toMin(w.end));
}

/** A trading session requires at least one configured window and an active window. */
export function scheduleAllowsTrading(ws: TimeWindow[] | undefined, now: Date): boolean {
  return !!ws?.length && inside(ws, now);
}

/** Próxima abertura: o próximo horário de hoje ou, se já não há, o primeiro de amanhã. */
export function opening(ws: TimeWindow[], now: Date): { window: TimeWindow; tomorrow: boolean } | null {
  if (!ws.length) return null;
  const today = current(ws, now);
  if (today && !today.active) return { window: today.window, tomorrow: false };
  if (today?.active) return { window: today.window, tomorrow: false };
  return { window: [...ws].sort((a, b) => toMin(a.start) - toMin(b.start))[0], tomorrow: true };
}

/** Horário cujo aviso já devia ter saído (começa daqui a `lead` minutos ou já começou e ainda não acabou). */
export function due(ws: TimeWindow[], now: Date, lead: number, done: (w: TimeWindow) => boolean): TimeWindow | null {
  const m = minutesOf(now);
  return ws.find((w) => toMin(w.start) - lead <= m && m < toMin(w.end) && !done(w)) ?? null;
}

/** Calendário (.ics) com um evento diário por horário e alarme antes. Funciona com o site fechado. */
export function toIcs(ws: TimeWindow[], lead: number): string {
  const day = new Date();
  const ymd = `${day.getFullYear()}${pad(day.getMonth() + 1)}${pad(day.getDate())}`;
  const stamp = `${ymd}T000000`;
  const at = (t: string) => `${ymd}T${t.slice(0, 2)}${t.slice(3)}00`;
  const events = ws.map((w, i) =>
    ["BEGIN:VEVENT", `UID:trademind-${i}-${w.start.replace(":", "")}@trademind`, `DTSTAMP:${stamp}`, `DTSTART:${at(w.start)}`, `DTEND:${at(w.end)}`, "RRULE:FREQ=DAILY", `SUMMARY:${t("TradeMind: check-in antes de operar")}`, `DESCRIPTION:${t("Abre o TradeMind e faz o check-in antes da sessão.")}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t("TradeMind: check-in antes de operar")}`, `TRIGGER:-PT${lead}M`, "END:VALARM", "END:VEVENT"].join("\r\n"),
  );
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TradeMind//PT", ...events, "END:VCALENDAR"].join("\r\n");
}
