import type { VercelRequest, VercelResponse } from "@vercel/node";
import { evaluateCheckIn } from "../shared/checkin.js";
import type { CheckInAnswers } from "../shared/types.js";

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  try {
    const payload = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) as CheckInAnswers;
    return res.status(200).json(evaluateCheckIn(payload));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Pedido inválido.";
    return res.status(400).json({ error: message });
  }
}
