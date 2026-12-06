import { createClient } from "@supabase/supabase-js";
import type { VercelRequest, VercelResponse } from "@vercel/node";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Método não permitido." }); }
  const authorization = req.headers.authorization;
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Inicia sessão para guardar o gerenciamento." });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(503).json({ error: "A base de dados não está configurada." });
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  try {
    const { data: auth, error: authError } = await supabase.auth.getUser(token);
    if (authError || !auth.user) return res.status(401).json({ error: "Sessão inválida. Inicia sessão novamente." });
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const startingBalance = Number(body?.startingBalance);
    const risk = Number(body?.riskPerTradePercent);
    const dailyLoss = Number(body?.maxDailyLossPercent);
    const maxTrades = Number(body?.maxTradesPerDay);
    if (!body?.readinessCheckId || !Number.isFinite(startingBalance) || startingBalance <= 0 ||
        !["AOA", "USD", "EUR"].includes(body?.currency) || !Number.isFinite(risk) || risk <= 0 || risk > 5 ||
        !Number.isFinite(dailyLoss) || dailyLoss <= 0 || dailyLoss > 10 ||
        !Number.isInteger(maxTrades) || maxTrades < 1 || maxTrades > 50 || risk * maxTrades > dailyLoss) {
      return res.status(400).json({ error: "Confirma os valores e respeita os limites definidos." });
    }
    const { data: check, error: checkError } = await supabase.from("readiness_checks")
      .select("id,concentration_passed,anxiety_passed,valid_until")
      .eq("id", body.readinessCheckId).eq("user_id", auth.user.id).maybeSingle();
    if (checkError || !check || !check.concentration_passed || !check.anxiety_passed || new Date(check.valid_until).getTime() <= Date.now()) {
      return res.status(403).json({ error: "Acesso bloqueado: precisas de dois testes aprovados e ainda válidos." });
    }
    const { data: plan, error: insertError } = await supabase.from("management_plans").insert({
      user_id: auth.user.id, readiness_check_id: check.id, starting_balance: startingBalance,
      currency: body.currency, risk_per_trade_percent: risk, max_daily_loss_percent: dailyLoss,
      max_trades_per_day: maxTrades
    }).select("id,starting_balance,currency,risk_per_trade_percent,max_daily_loss_percent,max_trades_per_day,created_at").single();
    if (insertError) throw insertError;
    return res.status(201).json({ plan });
  } catch (error) {
    return res.status(400).json({ error: error instanceof Error ? error.message : "Não foi possível guardar o gerenciamento." });
  }
}
