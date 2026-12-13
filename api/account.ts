import type { VercelRequest, VercelResponse } from "@vercel/node";
import { configured, db, whoIs } from "./_lib.js";

/**
 * Eliminar a própria conta (direito a apagar). Só com sessão válida e a palavra APAGAR.
 * Apaga tudo o que a app guarda desta pessoa e, por fim, a própria conta. A chave de serviço só existe aqui, no servidor.
 */
const URL_ = () => process.env.VITE_SUPABASE_URL ?? "";
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
/** Tabelas com os dados desta pessoa. Falhar numa não impede as outras: o apagar da conta também as leva por cascata. */
const TABLES = ["user_state", "payments", "subscriptions", "ai_usage", "history_usage"];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const who = await whoIs(req);
  if (!who || !configured()) return res.status(401).json({ error: "auth" });
  const body = (req.body ?? {}) as { action?: string; confirm?: string };
  if (body.action !== "delete" || body.confirm !== "APAGAR") return res.status(400).json({ error: "confirm" });

  // Uma subscrição de cartão continuaria a cobrar depois de a conta desaparecer: tem de ser cancelada primeiro.
  const sub = await db<{ provider: string | null; status: string }[]>(`subscriptions?user_id=eq.${who.id}&select=provider,status`);
  const row = sub.data?.[0];
  if (row?.provider === "paddle" && ["active", "trialing", "past_due"].includes(row.status)) return res.status(409).json({ error: "cancel_first" });

  for (const table of TABLES) await db(`${table}?user_id=eq.${who.id}`, { method: "DELETE", prefer: "return=minimal" });
  const r = await fetch(`${URL_()}/auth/v1/admin/users/${who.id}`, { method: "DELETE", headers: { apikey: SERVICE(), Authorization: `Bearer ${SERVICE()}` } });
  if (!r.ok) return res.status(502).json({ error: "auth_admin" });
  return res.status(200).json({ ok: true });
}
