import type { VercelRequest, VercelResponse } from "@vercel/node";
import { imageKind, sanitizeTrades } from "../shared/history.js";
import { allowed } from "./_lib.js";

/**
 * Lê um print do histórico da corretora e devolve as operações visíveis.
 * Nada é guardado no servidor. O resultado é só uma proposta: o trader confirma cada linha no ecrã.
 */
const MODEL = "anthropic/claude-haiku-5.5";
const MAX_IMAGE_CHARS = 3_000_000;

const PROMPT = `Recebes uma captura de ecrã do histórico de operações de uma corretora (opções binárias ou forex).
Extrai SÓ as operações fechadas que se leem com clareza, da mais antiga para a mais recente.
Para cada uma devolve: pnl (resultado em dinheiro, negativo se perdeu, positivo se ganhou, 0 se empate), stake (valor da entrada, só se estiver visível) e time (hora "HH:MM", só se estiver visível).
Não adivinhes nem completes valores em falta. Ignora operações abertas, saldos, nomes, e-mails e números de conta. Se a imagem não for um histórico de operações ou for ilegível, devolve a lista vazia e unreadable=true.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });

  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const auth = req.headers.authorization;
  if (!url || !key || !auth) return res.status(401).json({ error: "auth" });

  if (!(await allowed(req, res, "import"))) return;
  const image = (req.body as { image?: unknown })?.image;
  if (!imageKind(image, MAX_IMAGE_CHARS)) return res.status(400).json({ error: "image" });

  // Quota própria dos prints (10 por conta e 300 no total, por dia): uma chamada com imagem custa mais do que texto.
  const quota = await fetch(`${url}/rest/v1/rpc/consume_history_quota`, { method: "POST", headers: { apikey: key, Authorization: auth, "Content-Type": "application/json" }, body: "{}" });
  if (!quota.ok) return res.status(401).json({ error: "auth" });
  if ((await quota.json()) !== true) return res.status(429).json({ error: "quota" });

  const token = process.env.AI_GATEWAY_API_KEY ?? (req.headers["x-vercel-oidc-token"] as string | undefined);
  const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2500,
      messages: [{ role: "system", content: PROMPT }, { role: "user", content: [{ type: "text", text: "Extrai as operações deste histórico." }, { type: "image_url", image_url: { url: image } }] }],
      tools: [{ type: "function", function: { name: "registar", parameters: { type: "object", properties: { unreadable: { type: "boolean" }, trades: { type: "array", items: { type: "object", properties: { pnl: { type: "number" }, stake: { type: "number" }, time: { type: "string" } }, required: ["pnl"] } } }, required: ["trades", "unreadable"] } } }],
      tool_choice: { type: "function", function: { name: "registar" } },
    }),
  });
  if (!response.ok) {
    console.error("ai-history", response.status, (await response.text()).slice(0, 300));
    return res.status(503).json({ error: "ai_unavailable" });
  }
  try {
    const json = (await response.json()) as { choices: { message: { tool_calls: { function: { arguments: string } }[] } }[] };
    const out = JSON.parse(json.choices[0].message.tool_calls[0].function.arguments) as { trades?: unknown; unreadable?: boolean };
    const trades = sanitizeTrades(out.trades);
    return res.status(200).json({ trades, unreadable: !!out.unreadable || trades.length === 0 });
  } catch (error) {
    console.error("ai-history-reply", error);
    return res.status(503).json({ error: "ai_reply" });
  }
}
