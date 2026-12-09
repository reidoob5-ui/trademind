import { supabase } from "./lib/supabase";

export interface AiReply {
  reply: string;
  options?: string[];
  done: boolean;
  data?: Record<string, unknown>;
}
export interface Message {
  role: "user" | "assistant";
  content: string;
}

export async function askAI(task: "setup" | "checkin" | "mood", messages: Message[]): Promise<AiReply> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  if (!data.session) throw new Error("sem sessão");
  const response = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify({ task, messages }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`ia ${response.status}`);
  const reply = (await response.json()) as AiReply;
  if (typeof reply?.reply !== "string") throw new Error("ia resposta");
  return reply;
}

/** Envia o print do histórico (já reduzido) e recebe as linhas lidas. O trader confirma antes de guardar. */
export async function readHistory(image: string): Promise<{ trades: unknown; unreadable: boolean }> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  if (!data.session) throw new Error("sem sessão");
  const response = await fetch("/api/history", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify({ image }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new Error(`ia ${response.status}`);
  return (await response.json()) as { trades: unknown; unreadable: boolean };
}
