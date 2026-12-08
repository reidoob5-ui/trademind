import { supabase } from "./lib/supabase";
import { merge } from "./merge";
import { EMPTY, prune, type Data } from "./storage";

async function fetchRemote(userId: string): Promise<Data | null> {
  const { data, error } = await supabase!.from("user_state").select("data").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data ? prune({ ...EMPTY, ...(data.data as Partial<Data>) }) : null;
}

export async function pull(userId: string, local: Data): Promise<Data> {
  const remote = await fetchRemote(userId);
  return remote ? merge(local, remote) : local;
}

/** Só envia se o trader aceitou guardar na conta. Junta antes de escrever. */
export async function push(userId: string, local: Data): Promise<void> {
  if (!local.cloud && !local.erasedAt) return;
  const data = await pull(userId, local);
  const { error } = await supabase!.from("user_state").upsert({ user_id: userId, data });
  if (error) throw error;
}
