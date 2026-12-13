import type { PlanId } from "./plans.js";

const DAY = 86_400_000;
/** Quantos dias antes de acabar o plano o utilizador é avisado. */
export const WARN_DAYS = 5;

export type Feature = "today" | "plan" | "pricing" | "diary" | "progress" | "night" | "import" | "talk" | "duplo";

/** O plano mínimo de cada funcionalidade. Básico: check-in, veredicto, alertas, sessão e 7 dias de histórico. */
export const FEATURE_PLAN: Record<Feature, PlanId> = {
  today: "basic", plan: "basic", pricing: "basic", diary: "basic",
  progress: "professional", night: "professional", import: "professional",
  talk: "premium", duplo: "premium",
};
const RANK: Record<PlanId, number> = { basic: 1, professional: 2, premium: 3 };
/** Dias de histórico no Básico. */
export const BASIC_HISTORY_DAYS = 7;

export interface SubRow { plan: string; status: string; current_period_end: string | null }
export type AccessState = "open" | "admin" | "paid" | "expired";
export interface Access { state: AccessState; tier: PlanId | null; until: number | null }

const planOf = (p: string): PlanId | null => (p === "pro" ? "professional" : p === "basic" || p === "professional" || p === "premium" ? p : null);

/**
 * O que a conta pode usar. Sem `enforce` tudo está aberto (antes de os pagamentos estarem ligados).
 * Só se usa com plano pago e dentro da validade (ou dado pelo admin). Sem teste grátis: sem plano, nada abre além dos planos.
 */
export function accessOf(input: { sub: SubRow | null; createdAt: number; now: number; admin?: boolean; enforce: boolean }): Access {
  const { sub, now } = input;
  if (!input.enforce) return { state: "open", tier: "premium", until: null };
  if (input.admin) return { state: "admin", tier: "premium", until: null };
  const end = sub?.current_period_end ? Date.parse(sub.current_period_end) : 0;
  const tier = sub ? planOf(sub.plan) : null;
  if (sub && sub.status === "active" && tier && end > now) return { state: "paid", tier, until: end };
  return { state: "expired", tier: null, until: null };
}

/** Dias que faltam (arredondados para cima) quando o plano está a acabar; senão null. */
export const expiringIn = (a: Access, now: number): number | null =>
  a.state === "paid" && a.until !== null && a.until - now <= WARN_DAYS * DAY ? Math.max(1, Math.ceil((a.until - now) / DAY)) : null;

export const can = (a: Access, f: Feature): boolean => f === "pricing" || (a.tier !== null && RANK[a.tier] >= RANK[FEATURE_PLAN[f]]);
