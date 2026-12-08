import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import App from "./App";
import { arrivedForRecovery, arrivedWithLinkError, supabase } from "./lib/supabase";
import Auth, { NewPassword, type AuthMode } from "./screens/Auth";
import Landing from "./screens/Landing";
import Brand from "./Brand";

/** Ordem das páginas: inicial com planos → criar conta ou entrar → app. */
export default function Root() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [page, setPage] = useState<AuthMode | null>(arrivedWithLinkError ? "login" : null);
  const [recovery, setRecovery] = useState(arrivedForRecovery);
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") setPage(null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!ready) return <main className="shell"><nav className="topbar"><Brand /></nav><section className="panel">A preparar a tua conta...</section></main>;
  if (session && recovery) return <NewPassword onDone={() => setRecovery(false)} />;
  if (session) return <App key={session.user.id} userId={session.user.id} onSignOut={async () => { await supabase?.auth.signOut({ scope: "local" }); }} />;
  if (guest) return <App onSignOut={async () => setGuest(false)} />;
  if (page) return <Auth mode={page} linkError={arrivedWithLinkError} onMode={setPage} onHome={() => setPage(null)} onGuest={() => setGuest(true)} />;
  return <Landing onSignup={() => setPage("signup")} onLogin={() => setPage("login")} />;
}
