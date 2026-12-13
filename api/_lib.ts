import type { VercelRequest, VercelResponse } from "@vercel/node";
import { accessOf, can, type Access, type Feature, type SubRow } from "../shared/access.js";
import { periodEnd } from "../shared/billing.js";
import type { PlanId } from "../shared/plans.js";

/** Funções de servidor dos pagamentos. A chave de serviço do Supabase só existe aqui, nunca no navegador. */
const URL_ = () => process.env.VITE_SUPABASE_URL ?? "";
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export const configured = () => !!URL_() && !!SERVICE();

export interface Who { id: string; email: string; createdAt: number; confirmed: boolean }

/** Quem faz o pedido: valida o token na própria Supabase. Contas bloqueadas não passam. */
export async function whoIs(req: VercelRequest): Promise<Who | null> {
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const auth = req.headers.authorization;
  if (!URL_() || !key || !auth) return null;
  const r = await fetch(`${URL_()}/auth/v1/user`, { headers: { apikey: key, Authorization: auth } });
  if (!r.ok) return null;
  const u = (await r.json()) as { id?: string; email?: string; created_at?: string; email_confirmed_at?: string | null; banned_until?: string | null };
  if (typeof u.id !== "string") return null;
  if (u.banned_until && Date.parse(u.banned_until) > Date.now()) return null;
  return { id: u.id, email: (u.email ?? "").toLowerCase(), createdAt: Date.parse(u.created_at ?? "") || 0, confirmed: !!u.email_confirmed_at };
}
export const userOf = async (req: VercelRequest): Promise<string | null> => (await whoIs(req))?.id ?? null;

/** Só estes emails (lista no servidor, separada por vírgulas) são admins. */
export const isAdmin = (who: Who | null): boolean => !!who && who.confirmed && (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((e) => e.trim()).filter(Boolean).includes(who.email);

/** Os planos só se aplicam quando ENFORCE_PLANS=1 (o mesmo valor que o navegador lê em VITE_ENFORCE_PLANS). */
export const enforced = () => (process.env.VITE_ENFORCE_PLANS ?? process.env.ENFORCE_PLANS) === "1";

/** O acesso desta conta, lido no servidor: o navegador não decide. */
export async function accessFor(who: Who): Promise<Access> {
  if (!enforced()) return accessOf({ sub: null, createdAt: who.createdAt, now: Date.now(), enforce: false });
  const r = await db<SubRow[]>(`subscriptions?user_id=eq.${who.id}&select=plan,status,current_period_end`);
  return accessOf({ sub: r.data?.[0] ?? null, createdAt: who.createdAt, now: Date.now(), admin: isAdmin(who), enforce: true });
}

/** Barreira dos serviços pagos (IA). Devolve true se pode; senão já respondeu 402. */
export async function allowed(req: VercelRequest, res: VercelResponse, feature: Feature): Promise<boolean> {
  if (!enforced()) return true;
  const who = await whoIs(req);
  if (!who || !configured()) { res.status(401).json({ error: "auth" }); return false; }
  if (can(await accessFor(who), feature)) return true;
  res.status(402).json({ error: "plan", feature });
  return false;
}

/** Pedido à base de dados com a chave de serviço (ignora RLS: só para código do servidor). */
export async function db<T = unknown>(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<{ ok: boolean; status: number; data: T }> {
  const r = await fetch(`${URL_()}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: { apikey: SERVICE(), Authorization: `Bearer ${SERVICE()}`, "Content-Type": "application/json", Prefer: init.prefer ?? "return=representation" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await r.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* resposta sem JSON */ }
  // Se o PostgREST recusar (permissões, coluna inexistente...), regista o motivo e devolve data=null:
  // quem chama já verifica `ok` e usa `data?.`, em vez de rebentar com um objeto de erro no lugar da lista.
  if (!r.ok) { console.error("db", init.method ?? "GET", path.split("?")[0], r.status, text.slice(0, 200)); data = null; }
  return { ok: r.ok, status: r.status, data: data as T };
}

export const rawBody = async (req: VercelRequest): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(typeof c === "string" ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString("utf8");
};

/** Dá 30 dias (soma-se ao que ainda resta, seja do plano que for) e guarda a subscrição. Só o servidor chama isto. */
export async function grantMonth(userId: string, plan: PlanId, provider: "appypay" | "nowpayments" | "manual", days?: number): Promise<boolean> {
  const now = Date.now();
  const cur = await db<{ plan: string; status: string; current_period_end: string | null }[]>(`subscriptions?user_id=eq.${userId}&select=plan,status,current_period_end`);
  const row = cur.data?.[0];
  const stillActive = row && row.status === "active" && row.current_period_end && Date.parse(row.current_period_end) > now ? Date.parse(row.current_period_end) : null;
  const end = days ? Math.max(now, stillActive ?? 0) + days * 86_400_000 : periodEnd(now, stillActive);
  const body = { user_id: userId, plan, status: "active", provider, current_period_start: new Date(now).toISOString(), current_period_end: new Date(end).toISOString(), updated_at: new Date(now).toISOString() };
  const r = await db(`subscriptions?on_conflict=user_id`, { method: "POST", body, prefer: "resolution=merge-duplicates,return=minimal" });
  if (!r.ok) return false;
  // O plano que a app usa fica também na conta, escrito só pelo servidor.
  await db(`user_state?user_id=eq.${userId}`, { method: "PATCH", body: { plan }, prefer: "return=minimal" });
  return true;
}
