import type { VercelRequest, VercelResponse } from "@vercel/node";
import { paddleVerified, planOfPrice, subscriptionStatus } from "../shared/billing.js";
import { configured, db, rawBody } from "./_lib.js";

/** O corpo cru é preciso para verificar a assinatura. */
export const config = { api: { bodyParser: false } };

interface Event {
  event_id: string;
  event_type: string;
  data: {
    id: string;
    status: string;
    customer_id?: string;
    custom_data?: { user_id?: string } | null;
    items?: { price?: { id?: string } }[];
    current_billing_period?: { starts_at: string; ends_at: string } | null;
  };
}

/** Webhook do Paddle (cartão, estrangeiros). Só com assinatura válida; o utilizador vem do custom_data posto no checkout. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret || !configured()) return res.status(503).json({ error: "not_configured" });
  const raw = await rawBody(req);
  if (!paddleVerified(raw, req.headers["paddle-signature"] as string | undefined, secret)) return res.status(401).json({ error: "signature" });

  let e: Event;
  try { e = JSON.parse(raw) as Event; } catch { return res.status(400).json({ error: "body" }); }
  if (!e.event_type?.startsWith("subscription.")) return res.status(200).json({ ok: true, ignored: true });

  // Cada evento só conta uma vez.
  const seen = await db("webhook_events", { method: "POST", body: { id: e.event_id, provider: "paddle" }, prefer: "return=minimal" });
  if (seen.status === 409) return res.status(200).json({ ok: true, duplicate: true });
  if (!seen.ok) return res.status(500).json({ error: "db" });

  const user = e.data.custom_data?.user_id;
  const plan = planOfPrice(e.data.items?.[0]?.price?.id, process.env);
  if (!user || !/^[0-9a-f-]{36}$/.test(user) || !plan) return res.status(200).json({ ok: true, unmatched: true });

  const status = subscriptionStatus(e.data.status);
  const row = {
    user_id: user, plan, status, provider: "paddle", provider_customer_id: e.data.customer_id ?? null, provider_subscription_id: e.data.id,
    current_period_start: e.data.current_billing_period?.starts_at ?? null, current_period_end: e.data.current_billing_period?.ends_at ?? null, updated_at: new Date().toISOString(),
  };
  const saved = await db("subscriptions?on_conflict=user_id", { method: "POST", body: row, prefer: "resolution=merge-duplicates,return=minimal" });
  if (!saved.ok) { await db(`webhook_events?id=eq.${encodeURIComponent(e.event_id)}`, { method: "DELETE", prefer: "return=minimal" }); return res.status(500).json({ error: "db" }); }
  await db(`user_state?user_id=eq.${user}`, { method: "PATCH", body: { plan: status === "active" || status === "trialing" ? plan : null }, prefer: "return=minimal" });
  return res.status(200).json({ ok: true });
}
