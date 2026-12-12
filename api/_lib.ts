import type { VercelRequest } from "@vercel/node";
import { periodEnd } from "../shared/billing.js";
import type { PlanId } from "../shared/plans.js";

/** Funções de servidor dos pagamentos. A chave de serviço do Supabase só existe aqui, nunca no navegador. */
const URL_ = () => process.env.VITE_SUPABASE_URL ?? "";
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export const configured = () => !!URL_() && !!SERVICE();

/** Quem faz o pedido: valida o token na própria Supabase. */
export async function userOf(req: VercelRequest): Promise<string | null> {
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const auth = req.headers.authorization;
  if (!URL_() || !key || !auth) return null;
  const r = await fetch(`${URL_()}/auth/v1/user`, { headers: { apikey: key, Authorization: auth } });
  if (!r.ok) return null;
  const id = ((await r.json()) as { id?: string }).id;
  return typeof id === "string" ? id : null;
}

/** Pedido à base de dados com a chave de serviço (ignora RLS: só para código do servidor). */
export async function db<T = unknown>(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<{ ok: boolean; status: number; data: T }> {
  const r = await fetch(`${URL_()}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: { apikey: SERVICE(), Authorization: `Bearer ${SERVICE()}`, "Content-Type": "application/json", Prefer: init.prefer ?? "return=representation" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await r.text();
  return { ok: r.ok, status: r.status, data: (text ? JSON.parse(text) : null) as T };
}

export const rawBody = async (req: VercelRequest): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(typeof c === "string" ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString("utf8");
};

/** Dá 30 dias (soma-se ao que ainda resta) e guarda a subscrição. Só o servidor chama isto. */
export async function grantMonth(userId: string, plan: PlanId, provider: "appypay"): Promise<boolean> {
  const now = Date.now();
  const cur = await db<{ plan: string; status: string; current_period_end: string | null }[]>(`subscriptions?user_id=eq.${userId}&select=plan,status,current_period_end`);
  const row = cur.data?.[0];
  const stillActive = row && row.status === "active" && row.plan === plan && row.current_period_end ? Date.parse(row.current_period_end) : null;
  const end = periodEnd(now, stillActive);
  const body = { user_id: userId, plan, status: "active", provider, current_period_start: new Date(now).toISOString(), current_period_end: new Date(end).toISOString(), updated_at: new Date(now).toISOString() };
  const r = await db(`subscriptions?on_conflict=user_id`, { method: "POST", body, prefer: "resolution=merge-duplicates,return=minimal" });
  if (!r.ok) return false;
  // O plano que a app usa fica também na conta, escrito só pelo servidor.
  await db(`user_state?user_id=eq.${userId}`, { method: "PATCH", body: { plan }, prefer: "return=minimal" });
  return true;
}
