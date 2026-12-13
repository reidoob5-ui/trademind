import type { VercelRequest, VercelResponse } from "@vercel/node";
import { angolaPhone, payState, priceAoa } from "../shared/billing.js";
import { PLANS, type PlanId } from "../shared/plans.js";
import { configured, db, grantMonth, userOf } from "./_lib.js";

/**
 * Multicaixa Express (Angola) via AppyPay. O preço é calculado aqui, nunca vem do navegador.
 * O plano só é ativado quando o AppyPay confirma, lido do lado do servidor, que a cobrança foi paga.
 *
 * ATENÇÃO: os campos do AppyPay abaixo seguem a documentação pública e o SDK da comunidade; confirmar no sandbox
 * (caminhos, nomes dos campos e do método de pagamento) antes de abrir ao público.
 */
const API = () => (process.env.APPYPAY_API_URL ?? "").replace(/\/$/, "");

async function token(): Promise<string | null> {
  const r = await fetch(process.env.APPYPAY_TOKEN_URL ?? "https://auth.appypay.co.ao/connect/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: process.env.APPYPAY_CLIENT_ID ?? "", client_secret: process.env.APPYPAY_CLIENT_SECRET ?? "", ...(process.env.APPYPAY_SCOPE ? { scope: process.env.APPYPAY_SCOPE } : {}) }),
  });
  return r.ok ? (((await r.json()) as { access_token?: string }).access_token ?? null) : null;
}

const ready = () => configured() && !!API() && !!process.env.APPYPAY_CLIENT_ID && !!process.env.APPYPAY_CLIENT_SECRET && !!process.env.APPYPAY_PAYMENT_METHOD && Number(process.env.AOA_PER_USD) > 0;

interface Payment { id: string; user_id: string; plan: PlanId; status: "pending" | "paid" | "failed"; provider: string; provider_charge_id: string | null }

/** Pergunta ao AppyPay (e não ao navegador) em que estado está a cobrança, e ativa o plano uma só vez. */
export async function settle(paymentId: string): Promise<Payment["status"] | null> {
  const found = await db<Payment[]>(`payments?id=eq.${paymentId}&select=id,user_id,plan,status,provider,provider_charge_id`);
  const p = found.data?.[0];
  if (!p) return null;
  // Cripto: quem confirma é o aviso assinado do NOWPayments (api/nowpayments.ts); aqui só se lê.
  if (p.provider !== "appypay" || p.status !== "pending" || !p.provider_charge_id || !ready()) return p.status;
  const t = await token();
  if (!t) return p.status;
  const r = await fetch(`${API()}/charges/${encodeURIComponent(p.provider_charge_id)}`, { headers: { Authorization: `Bearer ${t}` } });
  if (!r.ok) return p.status;
  const j = (await r.json()) as { responseStatus?: { status?: string }; status?: string };
  const state = payState(j.responseStatus?.status ?? j.status);
  if (state === "pending") return "pending";
  // Só quem passa de «pendente» a «pago» ativa o plano: uma chamada repetida não dá dias a mais.
  const flip = await db<{ id: string }[]>(`payments?id=eq.${p.id}&status=eq.pending`, { method: "PATCH", body: { status: state, paid_at: state === "paid" ? new Date().toISOString() : null } });
  if (state === "paid" && flip.data?.length) await grantMonth(p.user_id, p.plan, "appypay");
  return state;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!configured()) return res.status(503).json({ error: "not_configured" });
  const user = await userOf(req);
  if (!user) return res.status(401).json({ error: "auth" });
  const body = (req.body ?? {}) as { action?: string; plan?: string; phone?: string; paymentId?: string };

  if (body.action === "status") {
    if (typeof body.paymentId !== "string" || !/^[0-9a-f-]{36}$/.test(body.paymentId)) return res.status(400).json({ error: "payment" });
    const mine = await db<{ id: string }[]>(`payments?id=eq.${body.paymentId}&user_id=eq.${user}&select=id`);
    if (!mine.data?.length) return res.status(404).json({ error: "payment" });
    return res.status(200).json({ status: await settle(body.paymentId) });
  }

  if (!ready()) return res.status(503).json({ error: "not_configured" });

  const plan = PLANS.find((p) => p.id === body.plan);
  if (body.action === "quote") return plan ? res.status(200).json({ amount: priceAoa(plan.priceUsd, Number(process.env.AOA_PER_USD)), currency: "AOA", days: 30 }) : res.status(400).json({ error: "plan" });
  const phone = angolaPhone(String(body.phone ?? ""));
  if (!plan) return res.status(400).json({ error: "plan" });
  if (!phone) return res.status(400).json({ error: "phone" });
  const amount = priceAoa(plan.priceUsd, Number(process.env.AOA_PER_USD));

  // Uma cobrança pendente de cada vez: evita pedidos repetidos no telemóvel do cliente.
  await db(`payments?user_id=eq.${user}&provider=eq.appypay&status=eq.pending&created_at=lt.${encodeURIComponent(new Date(Date.now() - 10 * 60_000).toISOString())}`, { method: "PATCH", body: { status: "failed" }, prefer: "return=minimal" });
  const open = await db<{ id: string }[]>(`payments?user_id=eq.${user}&provider=eq.appypay&status=eq.pending&select=id`);
  if (open.data?.length) return res.status(409).json({ error: "pending", paymentId: open.data[0].id });

  const created = await db<{ id: string }[]>("payments", { method: "POST", body: { user_id: user, plan: plan.id, amount, currency: "AOA" } });
  const id = created.data?.[0]?.id;
  if (!created.ok || !id) return res.status(500).json({ error: "db" });

  const t = await token();
  const charge = t
    ? await fetch(`${API()}/charges`, {
        method: "POST",
        headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({ amount, currency: "AOA", description: `TradeMind ${plan.name} (30 dias)`, merchantTransactionId: id, paymentMethod: process.env.APPYPAY_PAYMENT_METHOD, paymentInfo: { phoneNumber: phone } }),
      })
    : null;
  if (!charge?.ok) {
    console.error("appypay-create", charge?.status, charge ? (await charge.text()).replace(/\d{6,}/g, "…").slice(0, 300) : "sem token");
    await db(`payments?id=eq.${id}`, { method: "PATCH", body: { status: "failed" }, prefer: "return=minimal" });
    return res.status(502).json({ error: "provider" });
  }
  const j = (await charge.json()) as { id?: string };
  if (j.id) await db(`payments?id=eq.${id}`, { method: "PATCH", body: { provider_charge_id: j.id }, prefer: "return=minimal" });
  return res.status(200).json({ paymentId: id, amount, currency: "AOA" });
}
