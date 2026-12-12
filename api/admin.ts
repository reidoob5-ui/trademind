import type { VercelRequest, VercelResponse } from "@vercel/node";
import { accessOf } from "../shared/access.js";
import { PLANS } from "../shared/plans.js";
import { configured, db, enforced, grantMonth, isAdmin, whoIs } from "./_lib.js";

/**
 * Painel de admin: só dados da CONTA (email, plano, validade, pagamentos, uso da IA).
 * Nunca lê o diário, as emoções nem o plano de trading (guardrail 9). Cada ação fica no admin_log.
 */
const URL_ = () => process.env.VITE_SUPABASE_URL ?? "";
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const UUID = /^[0-9a-f-]{36}$/;

interface AuthUser { id: string; email?: string; created_at?: string; last_sign_in_at?: string | null; banned_until?: string | null }

const log = (admin: string, action: string, target: string | null, details: object = {}) =>
  db("admin_log", { method: "POST", body: { admin_id: admin, action, target, details }, prefer: "return=minimal" });

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const who = await whoIs(req);
  if (!who) return res.status(401).json({ error: "auth" });
  const body = (req.body ?? {}) as { action?: string; userId?: string; plan?: string; days?: number };
  // Quem não é admin só fica a saber que não é: sem pistas.
  if (!configured() || !isAdmin(who)) return body.action === "me" ? res.status(200).json({ admin: false }) : res.status(403).json({ error: "forbidden" });
  if (body.action === "me") return res.status(200).json({ admin: true });

  if (body.action === "list") {
    const r = await fetch(`${URL_()}/auth/v1/admin/users?page=1&per_page=200`, { headers: { apikey: SERVICE(), Authorization: `Bearer ${SERVICE()}` } });
    if (!r.ok) return res.status(502).json({ error: "auth_admin" });
    const users = ((await r.json()) as { users?: AuthUser[] }).users ?? [];
    const today = new Date().toISOString().slice(0, 10);
    const [subs, pays, ai] = await Promise.all([
      db<{ user_id: string; plan: string; status: string; provider: string | null; current_period_end: string | null }[]>("subscriptions?select=user_id,plan,status,provider,current_period_end"),
      db<{ user_id: string; plan: string; amount: number; currency: string; status: string; created_at: string }[]>("payments?select=user_id,plan,amount,currency,status,created_at&order=created_at.desc&limit=500"),
      db<{ user_id: string; count: number }[]>(`ai_usage?day=eq.${today}&select=user_id,count`),
    ]);
    const now = Date.now();
    const out = users.map((u) => {
      const sub = subs.data?.find((s) => s.user_id === u.id) ?? null;
      const access = accessOf({ sub, createdAt: Date.parse(u.created_at ?? "") || 0, now, enforce: true });
      return {
        id: u.id, email: u.email ?? "", createdAt: u.created_at ?? null, lastSignIn: u.last_sign_in_at ?? null,
        blocked: !!u.banned_until && Date.parse(u.banned_until) > now,
        state: access.state, tier: access.tier, until: access.until, provider: sub?.provider ?? null,
        aiToday: ai.data?.find((a) => a.user_id === u.id)?.count ?? 0,
        payments: (pays.data ?? []).filter((p) => p.user_id === u.id).slice(0, 3),
      };
    }).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    return res.status(200).json({ users: out, enforcing: enforced() });
  }

  const target = body.userId;
  if (typeof target !== "string" || !UUID.test(target)) return res.status(400).json({ error: "user" });

  if (body.action === "grant") {
    const plan = PLANS.find((p) => p.id === body.plan);
    const days = Math.floor(Number(body.days));
    if (!plan || !(days >= 1 && days <= 365)) return res.status(400).json({ error: "grant" });
    if (!(await grantMonth(target, plan.id, "manual", days))) return res.status(500).json({ error: "db" });
    await log(who.id, "grant", target, { plan: plan.id, days });
    return res.status(200).json({ ok: true });
  }

  if (body.action === "revoke") {
    const now = new Date().toISOString();
    await db(`subscriptions?user_id=eq.${target}`, { method: "PATCH", body: { status: "cancelled", current_period_end: now, updated_at: now }, prefer: "return=minimal" });
    await db(`user_state?user_id=eq.${target}`, { method: "PATCH", body: { plan: null }, prefer: "return=minimal" });
    await log(who.id, "revoke", target);
    return res.status(200).json({ ok: true });
  }

  if (body.action === "block" || body.action === "unblock") {
    if (target === who.id) return res.status(400).json({ error: "self" });
    const r = await fetch(`${URL_()}/auth/v1/admin/users/${target}`, { method: "PUT", headers: { apikey: SERVICE(), Authorization: `Bearer ${SERVICE()}`, "Content-Type": "application/json" }, body: JSON.stringify({ ban_duration: body.action === "block" ? "876000h" : "none" }) });
    if (!r.ok) return res.status(502).json({ error: "auth_admin" });
    await log(who.id, body.action, target);
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: "action" });
}
