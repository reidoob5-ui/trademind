import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cryptoState, nowpaymentsVerified } from "../shared/billing.js";
import type { PlanId } from "../shared/plans.js";
import { configured, db, grantMonth, rawBody } from "./_lib.js";

/** O corpo cru e o cabeçalho são precisos para verificar a assinatura. */
export const config = { api: { bodyParser: false } };

interface Ipn { payment_status?: string; order_id?: string; price_amount?: number | string; price_currency?: string; payment_id?: number | string }

/**
 * Aviso do NOWPayments. Só vale com assinatura válida. Ativa os 30 dias uma única vez, só se o estado for
 * «finished» e a fatura corresponder à cobrança que criámos (mesmo valor, em dólares). Pagar a menos não ativa nada.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const secret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!secret || !configured()) return res.status(503).json({ error: "not_configured" });
  const raw = await rawBody(req);
  if (!nowpaymentsVerified(raw, req.headers["x-nowpayments-sig"] as string | undefined, secret)) return res.status(401).json({ error: "signature" });

  let e: Ipn;
  try { e = JSON.parse(raw) as Ipn; } catch { return res.status(400).json({ error: "body" }); }
  const id = String(e.order_id ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(200).json({ ok: true, unmatched: true });
  const found = await db<{ id: string; user_id: string; plan: PlanId; amount: number; status: string }[]>(`payments?id=eq.${id}&provider=eq.nowpayments&select=id,user_id,plan,amount,status`);
  const p = found.data?.[0];
  if (!p) return res.status(200).json({ ok: true, unmatched: true });

  const state = cryptoState(e.payment_status);
  if (state === "pending" || p.status === "paid") return res.status(200).json({ ok: true });
  if (state === "failed") {
    if (p.status === "pending") await db(`payments?id=eq.${p.id}&status=eq.pending`, { method: "PATCH", body: { status: "failed" }, prefer: "return=minimal" });
    return res.status(200).json({ ok: true });
  }
  // «finished»: confere que é a fatura certa. Uma fatura que expirou na nossa conta mas foi paga a tempo também conta.
  if (String(e.price_currency).toLowerCase() !== "usd" || Number(e.price_amount) !== Number(p.amount)) {
    console.error("nowpayments-mismatch", p.id, e.price_currency, e.price_amount);
    return res.status(200).json({ ok: true, mismatch: true });
  }
  const flip = await db<{ id: string }[]>(`payments?id=eq.${p.id}&status=in.(pending,failed)`, { method: "PATCH", body: { status: "paid", paid_at: new Date().toISOString() } });
  if (flip.data?.length) {
    if (!(await grantMonth(p.user_id, p.plan, "nowpayments"))) {
      await db(`payments?id=eq.${p.id}`, { method: "PATCH", body: { status: "pending" }, prefer: "return=minimal" });
      return res.status(500).json({ error: "db" });
    }
  }
  return res.status(200).json({ ok: true });
}
