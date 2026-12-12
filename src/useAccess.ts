import { useCallback, useEffect, useState } from "react";
import { accessOf, type Access, type SubRow } from "../shared/access";
import { supabase } from "./lib/supabase";

/** Aviso: o navegador só mostra; quem barra de verdade os serviços pagos (IA) é o servidor. */
export const ENFORCE = (import.meta.env as Record<string, string | undefined>).VITE_ENFORCE_PLANS === "1";

export async function api(path: string, body: object): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  if (!data.session) return { ok: false, status: 401, json: {} };
  try {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status, json: (await r.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { ok: false, status: 0, json: {} };
  }
}

/** O acesso desta conta: plano pago, teste de 7 dias ou nada. Sem conta (modo convidado) e sem planos ligados, tudo aberto. */
export function useAccess(userId: string | undefined, createdAt: string | undefined): { access: Access | null; admin: boolean; refresh: () => void } {
  const [sub, setSub] = useState<SubRow | null | undefined>(undefined);
  const [admin, setAdmin] = useState(false);
  const refresh = useCallback(() => {
    if (!userId || !supabase) return;
    void supabase.from("subscriptions").select("plan,status,current_period_end").eq("user_id", userId).maybeSingle().then(({ data }) => setSub((data as SubRow | null) ?? null));
  }, [userId]);
  useEffect(() => {
    refresh();
    if (!userId) return;
    void api("/api/admin", { action: "me" }).then((r) => setAdmin(r.json.admin === true));
  }, [userId, refresh]);
  if (!userId) return { access: accessOf({ sub: null, createdAt: 0, now: Date.now(), enforce: false }), admin: false, refresh };
  if (sub === undefined) return { access: null, admin, refresh };
  return { access: accessOf({ sub, createdAt: Date.parse(createdAt ?? "") || 0, now: Date.now(), admin, enforce: ENFORCE }), admin, refresh };
}
