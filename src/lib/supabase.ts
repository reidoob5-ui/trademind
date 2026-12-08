import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** O link do email chega com dados no endereço. Lemos antes de o cliente os limpar. */
const hash = new URLSearchParams(window.location.hash.slice(1));
export const arrivedForRecovery = hash.get("type") === "recovery";
export const arrivedWithLinkError = hash.has("error_code") || hash.has("error");

export const supabase = url && anonKey ? createClient(url, anonKey) : null;
