import { createHmac, timingSafeEqual } from "node:crypto";
import type { PlanId } from "./plans.js";

/** Cada pagamento por Multicaixa Express dá 30 dias. */
export const PERIOD_DAYS = 30;
const DAY = 86_400_000;

/** Preço em kwanzas: o preço em dólares vezes a taxa que o dono define, arredondado às 50 kz. */
export function priceAoa(usd: number, rate: number): number {
  if (!(usd > 0) || !(rate > 0)) return 0;
  return Math.max(50, Math.round((usd * rate) / 50) * 50);
}

/** Fim do novo período: paga-se antes de expirar e os dias somam-se. */
export function periodEnd(now: number, currentEnd: number | null): number {
  return Math.max(now, currentEnd ?? 0) + PERIOD_DAYS * DAY;
}

/** Número de angolano para o Multicaixa Express: 9 dígitos que começam por 9, com ou sem +244. */
export function angolaPhone(text: string): string | null {
  const digits = text.replace(/[\s().-]/g, "").replace(/^(\+|00)/, "");
  const local = digits.startsWith("244") ? digits.slice(3) : digits;
  return /^9\d{8}$/.test(local) ? local : null;
}

export type PayState = "paid" | "failed" | "pending";
/** Estado de uma cobrança do AppyPay (texto livre) como pago, falhado ou ainda à espera. */
export function payState(status: unknown): PayState {
  const s = String(status ?? "").toLowerCase();
  if (/^(success|successful|paid|approved|completed)$/.test(s)) return "paid";
  if (/(fail|reject|declin|cancel|expir|denied|error|timeout)/.test(s)) return "failed";
  return "pending";
}

/** Assinatura do webhook do Paddle: `ts=<unix>;h1=<hex>` sobre `ts:corpo`. Tolerância curta contra repetições. */
export function paddleVerified(raw: string, header: string | undefined, secret: string, now = Date.now(), toleranceSec = 300): boolean {
  if (!header || !secret) return false;
  const parts = header.split(";").map((p) => p.split("="));
  const ts = parts.find(([k]) => k === "ts")?.[1];
  const sigs = parts.filter(([k]) => k === "h1").map(([, v]) => v);
  if (!ts || !sigs.length || Math.abs(now / 1000 - Number(ts)) > toleranceSec) return false;
  const want = createHmac("sha256", secret).update(`${ts}:${raw}`).digest();
  return sigs.some((h) => {
    const got = Buffer.from(h ?? "", "hex");
    return got.length === want.length && timingSafeEqual(got, want);
  });
}

/** Qual o plano do TradeMind a que corresponde um preço do Paddle (ids configurados no servidor). */
export function planOfPrice(priceId: string | undefined, env: Record<string, string | undefined>): PlanId | null {
  if (!priceId) return null;
  const map: [PlanId, string | undefined][] = [["basic", env.PADDLE_PRICE_BASIC], ["professional", env.PADDLE_PRICE_PROFESSIONAL], ["premium", env.PADDLE_PRICE_PREMIUM]];
  return map.find(([, id]) => id && id === priceId)?.[0] ?? null;
}

/** Estado do Paddle para o estado da subscrição do TradeMind. */
export function subscriptionStatus(paddle: string): "active" | "trialing" | "past_due" | "cancelled" | "expired" | "inactive" {
  return ({ active: "active", trialing: "trialing", past_due: "past_due", canceled: "cancelled", paused: "inactive" } as const)[paddle as "active"] ?? "inactive";
}

/** Ordena as chaves de um objeto, em todos os níveis (é assim que o NOWPayments assina os avisos). */
export function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => [k, sortKeys(v)]));
  return value;
}

/** Aviso (IPN) do NOWPayments: HMAC-SHA512, com o segredo IPN, do JSON com as chaves ordenadas, no cabeçalho x-nowpayments-sig. */
export function nowpaymentsVerified(raw: string, header: string | undefined, secret: string): boolean {
  if (!header || !secret) return false;
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return false; }
  const want = createHmac("sha512", secret).update(JSON.stringify(sortKeys(body))).digest();
  const got = Buffer.from(header.toLowerCase(), "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Estado de um pagamento em cripto. Só «finished» é pago; pagar a menos (partially_paid) não ativa nada. */
export function cryptoState(status: unknown): PayState {
  const s = String(status ?? "").toLowerCase();
  if (s === "finished") return "paid";
  if (s === "failed" || s === "refunded" || s === "expired") return "failed";
  return "pending";
}

/** Falta o aviso de fim de plano? Entra na janela dos 5 dias e ainda não foi avisado para este fim. */
export function reminderDue(end: string | null, remindedFor: string | null, now: number, warnDays = 5): boolean {
  const e = end ? Date.parse(end) : NaN;
  if (!Number.isFinite(e) || e <= now || e - now > warnDays * 86_400_000) return false;
  return !remindedFor || Date.parse(remindedFor) !== e;
}
