import type { VercelRequest, VercelResponse } from "@vercel/node";
import { reminderDue } from "../shared/billing.js";
import { configured, db } from "./_lib.js";

/**
 * Aviso por email 5 dias antes do plano acabar. Corre uma vez por dia (Vercel Cron, ver vercel.json).
 * Precisa de CRON_SECRET (a Vercel envia-o no cabeçalho) e RESEND_API_KEY (conta em resend.com).
 * RESEND_FROM é opcional; sem domínio verificado só se pode enviar para o dono da conta Resend.
 */
const URL_ = () => process.env.VITE_SUPABASE_URL ?? "";
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const site = () => process.env.SITE_URL ?? "https://trademind-gold.vercel.app";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "auth" });
  const resend = process.env.RESEND_API_KEY;
  if (!configured() || !resend) return res.status(503).json({ error: "not_configured" });

  const now = Date.now();
  const soon = new Date(now + 5 * 86_400_000).toISOString();
  const rows = await db<{ user_id: string; plan: string; current_period_end: string; reminded_for: string | null }[]>(
    `subscriptions?status=eq.active&current_period_end=gt.${encodeURIComponent(new Date(now).toISOString())}&current_period_end=lte.${encodeURIComponent(soon)}&select=user_id,plan,current_period_end,reminded_for`,
  );
  let sent = 0;
  for (const s of rows.data ?? []) {
    if (!reminderDue(s.current_period_end, s.reminded_for, now)) continue;
    const u = await fetch(`${URL_()}/auth/v1/admin/users/${s.user_id}`, { headers: { apikey: SERVICE(), Authorization: `Bearer ${SERVICE()}` } });
    const email = u.ok ? ((await u.json()) as { email?: string }).email : undefined;
    if (!email) continue;
    const days = Math.max(1, Math.ceil((Date.parse(s.current_period_end) - now) / 86_400_000));
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resend}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? "TradeMind <onboarding@resend.dev>",
        to: [email],
        subject: `O teu plano TradeMind acaba em ${days} ${days === 1 ? "dia" : "dias"}`,
        text: `O teu plano TradeMind acaba em ${days} ${days === 1 ? "dia" : "dias"}.\n\nRenova antes de acabar: os dias que restam contam primeiro e só depois entram os 30 novos.\n${site()} (aba Planos)\n\nSe não renovares, a app fica bloqueada até ativares um plano; o teu plano e o teu diário continuam guardados.\n\nTradeMind não é corretora, não dá sinais e não promete lucro.`,
      }),
    });
    if (!r.ok) { console.error("reminder-email", r.status, (await r.text()).slice(0, 200)); continue; }
    await db(`subscriptions?user_id=eq.${s.user_id}`, { method: "PATCH", body: { reminded_for: s.current_period_end }, prefer: "return=minimal" });
    sent++;
  }
  return res.status(200).json({ checked: rows.data?.length ?? 0, sent });
}
