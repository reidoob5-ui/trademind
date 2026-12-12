import type { PlanId } from "./plans.js";

/** Teste grátis de uma conta nova: tudo do Básico durante 7 dias. */
export const TRIAL_DAYS = 7;
const DAY = 86_400_000;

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
export type AccessState = "open" | "admin" | "paid" | "trial" | "expired";
export interface Access { state: AccessState; tier: PlanId | null; until: number | null }

const planOf = (p: string): PlanId | null => (p === "pro" ? "professional" : p === "basic" || p === "professional" || p === "premium" ? p : null);

/**
 * O que a conta pode usar. Sem `enforce` tudo está aberto (antes de os pagamentos estarem ligados).
 * Plano pago e dentro da validade > teste de 7 dias > nada.
 */
export function accessOf(input: { sub: SubRow | null; createdAt: number; now: number; admin?: boolean; enforce: boolean }): Access {
  const { sub, createdAt, now } = input;
  if (!input.enforce) return { state: "open", tier: "premium", until: null };
  if (input.admin) return { state: "admin", tier: "premium", until: null };
  const end = sub?.current_period_end ? Date.parse(sub.current_period_end) : 0;
  const tier = sub ? planOf(sub.plan) : null;
  if (sub && sub.status === "active" && tier && end > now) return { state: "paid", tier, until: end };
  const trialEnds = createdAt + TRIAL_DAYS * DAY;
  if (trialEnds > now) return { state: "trial", tier: "basic", until: trialEnds };
  return { state: "expired", tier: null, until: null };
}

export const can = (a: Access, f: Feature): boolean => f === "pricing" || (a.tier !== null && RANK[a.tier] >= RANK[FEATURE_PLAN[f]]);
