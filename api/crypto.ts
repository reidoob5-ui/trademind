import type { VercelRequest, VercelResponse } from "@vercel/node";
import { PLANS } from "../shared/plans.js";
import { configured, db, userOf } from "./_lib.js";

/**
 * Pagamento em cripto (NOWPayments): a fatura é alojada por eles, o cliente escolhe a moeda, e 30 dias são ativados
 * só quando o aviso assinado (api/nowpayments.ts) disser «finished». Preço em dólares, igual ao do plano.
 *
 * ATENÇÃO: campos seguem a documentação pública e referências de terceiros; confirmar no sandbox
 * (NOWPAYMENTS_API_URL=https://api-sandbox.nowpayments.io/v1) antes de abrir ao público.
 */
const API = () => (process.env.NOWPAYMENTS_API_URL ?? "https://api.nowpayments.io/v1").replace(/\/$/, "");
const site = () => process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
const ready = () => configured() && !!process.env.NOWPAYMENTS_API_KEY && !!process.env.NOWPAYMENTS_IPN_SECRET && !!site();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!ready()) return res.status(503).json({ error: "not_configured" });
  const user = await userOf(req);
  if (!user) return res.status(401).json({ error: "auth" });
  const plan = PLANS.find((p) => p.id === (req.body as { plan?: string })?.plan);
  if (!plan) return res.status(400).json({ error: "plan" });

  // Uma fatura aberta de cada vez: devolve a que já existe (há menos de 30 minutos) e fecha as velhas.
  await db(`payments?user_id=eq.${user}&provider=eq.nowpayments&status=eq.pending&created_at=lt.${encodeURIComponent(new Date(Date.now() - 30 * 60_000).toISOString())}`, { method: "PATCH", body: { status: "failed" }, prefer: "return=minimal" });
  const open = await db<{ id: string; plan: string; checkout_url: string | null }[]>(`payments?user_id=eq.${user}&provider=eq.nowpayments&status=eq.pending&select=id,plan,checkout_url`);
  const same = open.data?.find((p) => p.plan === plan.id && p.checkout_url);
  if (same) return res.status(200).json({ paymentId: same.id, url: same.checkout_url });
  if (open.data?.length) await db(`payments?user_id=eq.${user}&provider=eq.nowpayments&status=eq.pending`, { method: "PATCH", body: { status: "failed" }, prefer: "return=minimal" });

  const created = await db<{ id: string }[]>("payments", { method: "POST", body: { user_id: user, plan: plan.id, provider: "nowpayments", amount: plan.priceUsd, currency: "USD" } });
  const id = created.data?.[0]?.id;
  if (!created.ok || !id) return res.status(500).json({ error: "db" });

  const r = await fetch(`${API()}/invoice`, {
    method: "POST",
    headers: { "x-api-key": process.env.NOWPAYMENTS_API_KEY ?? "", "Content-Type": "application/json" },
    body: JSON.stringify({ price_amount: plan.priceUsd, price_currency: "usd", order_id: id, order_description: `TradeMind ${plan.name} (30 dias)`, ipn_callback_url: `${site()}/api/nowpayments`, success_url: `${site()}/?pago=1`, cancel_url: `${site()}/` }),
  });
  const j = r.ok ? ((await r.json()) as { id?: string | number; invoice_url?: string }) : null;
  if (!j?.invoice_url || !j.invoice_url.startsWith("https://")) {
    console.error("nowpayments-create", r.status, r.ok ? "sem invoice_url" : (await r.text()).slice(0, 300));
    await db(`payments?id=eq.${id}`, { method: "PATCH", body: { status: "failed" }, prefer: "return=minimal" });
    return res.status(502).json({ error: "provider" });
  }
  await db(`payments?id=eq.${id}`, { method: "PATCH", body: { checkout_url: j.invoice_url, provider_charge_id: String(j.id ?? "") }, prefer: "return=minimal" });
  return res.status(200).json({ paymentId: id, url: j.invoice_url });
}
