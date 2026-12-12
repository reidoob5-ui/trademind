import type { VercelRequest } from "@vercel/node";

/**
 * Para onde vão os pedidos de IA. Se houver GROQ_API_KEY usa o Groq (API compatível com a da OpenAI);
 * senão usa o Vercel AI Gateway, como antes. Modelos mudam: ficam em variáveis (GROQ_MODEL, GROQ_VISION_MODEL).
 */
export interface AiTarget { url: string; token: string; model: string }

export function aiTarget(req: VercelRequest, vision = false): AiTarget | null {
  const groq = process.env.GROQ_API_KEY;
  if (groq) {
    return {
      url: "https://api.groq.com/openai/v1/chat/completions",
      token: groq,
      model: vision ? (process.env.GROQ_VISION_MODEL ?? "qwen/qwen3.8-27b") : (process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile"),
    };
  }
  const token = process.env.AI_GATEWAY_API_KEY ?? (req.headers["x-vercel-oidc-token"] as string | undefined) ?? process.env.VERCEL_OIDC_TOKEN;
  return token ? { url: "https://ai-gateway.vercel.sh/v1/chat/completions", token, model: "anthropic/claude-haiku-5.5" } : null;
}
