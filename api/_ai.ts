import type { VercelRequest } from "@vercel/node";

/**
 * Para onde vão os pedidos de IA. Se houver GROQ_API_KEY usa o Groq (API compatível com a da OpenAI) com uma
 * lista de modelos: se o primeiro falhar (não existe, limite, erro), tenta o seguinte. Sem chave, usa o Vercel AI Gateway.
 * Modelos mudam: ficam em variáveis (GROQ_MODELS e GROQ_VISION_MODELS, separados por vírgula).
 */
export interface AiTarget { url: string; token: string; models: string[]; /** true no Groq: pede JSON em vez de chamada de função, que os modelos de lá falham muitas vezes */ json: boolean }

const list = (v: string | undefined, fallback: string) => (v ?? fallback).split(",").map((m) => m.trim()).filter(Boolean);

export function aiTarget(req: VercelRequest, vision = false): AiTarget | null {
  const groq = process.env.GROQ_API_KEY;
  if (groq) {
    return {
      url: "https://api.groq.com/openai/v1/chat/completions",
      token: groq,
      models: vision
        ? list(process.env.GROQ_VISION_MODELS, "qwen/qwen3.8-27b")
        : list(process.env.GROQ_MODELS, "openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b"),
      json: true,
    };
  }
  const token = process.env.AI_GATEWAY_API_KEY ?? (req.headers["x-vercel-oidc-token"] as string | undefined) ?? process.env.VERCEL_OIDC_TOKEN;
  return token ? { url: "https://ai-gateway.vercel.sh/v1/chat/completions", token, models: ["anthropic/claude-haiku-5.5"], json: false } : null;
}

/** Ajustes por modelo: os gpt-oss "pensam" antes de responder, por isso pedimos pouco raciocínio e damos folga de tokens. */
export function tune(model: string, body: Record<string, unknown>): Record<string, unknown> {
  if (!model.startsWith("openai/gpt-oss")) return { ...body, model };
  return { ...body, model, reasoning_effort: "low", max_tokens: typeof body.max_tokens === "number" ? body.max_tokens + 600 : undefined };
}

/** O que se regista de um erro do fornecedor: só estado, tipo e código. Nunca o texto, que pode repetir o que o trader escreveu. */
export async function errorCode(r: Response): Promise<string> {
  try {
    const j = (await r.clone().json()) as { error?: { type?: unknown; code?: unknown } | string };
    if (typeof j.error === "string" || !j.error) return "";
    return [j.error.type, j.error.code].filter((x): x is string => typeof x === "string").join(" ").slice(0, 80);
  } catch { return ""; }
}

/** Só vale a pena tentar outro modelo quando o problema é do modelo ou do momento, não da chave ou do saldo. */
const retryable = (status: number) => status === 400 || status === 404 || status === 408 || status === 422 || status === 429 || status >= 500;

/** Tenta cada modelo por ordem; devolve a primeira resposta boa, ou a última falha. */
export async function callAi(target: AiTarget, body: Record<string, unknown>, timeoutMs: number, tag: string, accept?: (content: string) => boolean): Promise<Response> {
  let last: Response | null = null;
  for (const model of target.models) {
    try {
      const r = await fetch(target.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${target.token}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify(tune(model, body)),
      });
      if (r.ok) {
        // Resposta técnica ok mas com conteúdo inútil (JSON errado, schema copiado...): tenta o modelo seguinte.
        if (!accept) return r;
        let content = "";
        try { content = ((await r.clone().json()) as { choices?: { message?: { content?: string | null } }[] }).choices?.[0]?.message?.content ?? ""; } catch { /* sem texto */ }
        if (accept(content)) return r;
        console.error(tag, "resposta rejeitada", { model, caracteres: content.length });
        last = r;
        continue;
      }
      console.error(tag, "modelo falhou", { model, status: r.status, codigo: await errorCode(r) });
      last = r;
      if (!retryable(r.status)) return r;
    } catch (error) {
      console.error(tag, "modelo sem resposta", { model, erro: error instanceof Error ? error.name : "unknown" });
    }
  }
  if (last) return last;
  throw new Error("ai_unreachable");
}
