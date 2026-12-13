import { createClient } from "@supabase/supabase-js";

// Fora do Vite (testes em Node) não há import.meta.env nem window: o módulo carrega na mesma, sem cliente.
const env = (import.meta.env ?? {}) as Partial<ImportMetaEnv>;
const url = env.VITE_SUPABASE_URL as string | undefined;
const anonKey = env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** O link do email chega com dados no endereço. Lemos antes de o cliente os limpar. */
const hash = new URLSearchParams(typeof window === "undefined" ? "" : window.location.hash.slice(1));
export const arrivedForRecovery = hash.get("type") === "recovery";
export const arrivedWithLinkError = hash.has("error_code") || hash.has("error");

export const supabase = url && anonKey ? createClient(url, anonKey) : null;
