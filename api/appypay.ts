import type { VercelRequest, VercelResponse } from "@vercel/node";
import { settle } from "./pay.js";

/**
 * Aviso do AppyPay. Não se confia no conteúdo: serve só para dizer «vai ver». O estado verdadeiro
 * é sempre lido de volta ao AppyPay com as credenciais do servidor (settle).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const b = (req.body ?? {}) as { merchantTransactionId?: unknown; data?: { merchantTransactionId?: unknown } };
  const id = String(b.merchantTransactionId ?? b.data?.merchantTransactionId ?? "");
  if (/^[0-9a-f-]{36}$/.test(id)) await settle(id).catch((e) => console.error("appypay-callback", e));
  return res.status(200).json({ ok: true });
}
