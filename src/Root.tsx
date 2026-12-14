import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import App from "./App";
import { arrivedForRecovery, arrivedWithLinkError, supabase } from "./lib/supabase";
import Auth, { NewPassword, type AuthMode } from "./screens/Auth";
import Landing from "./screens/Landing";
import Legal, { legalFromHash, type LegalPage } from "./screens/Legal";
import Brand from "./Brand";
import Pricing from "./Pricing";
import { PLANS, type PlanId } from "../shared/plans";
import { LanguageSelect, useI18n } from "./i18n";

/** Ordem das páginas: inicial com planos → criar conta ou entrar → app. */
export default function Root() {
  const { t } = useI18n();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [page, setPage] = useState<AuthMode | null>(arrivedWithLinkError ? "login" : null);
  const [recovery, setRecovery] = useState(arrivedForRecovery);
  const [guest, setGuest] = useState(false);
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [planError, setPlanError] = useState("");
  const [legal, setLegal] = useState<LegalPage | null>(legalFromHash());

  // Endereços #/termos e #/privacidade abrem direto o documento.
  useEffect(() => {
    const onHash = () => setLegal(legalFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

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

  if (legal) return <Legal page={legal} onBack={() => { if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search); setLegal(null); }} />;
  if (!ready) return <main className="shell"><nav className="topbar"><Brand /><LanguageSelect /></nav><section className="panel">{t("common.loading")}</section></main>;
  if (session && recovery) return <NewPassword onDone={() => setRecovery(false)} />;
  // Contas antigas ou criadas sem plano: escolher antes de entrar.
  if (session && !PLANS.some((p) => p.id === session.user.user_metadata?.plan)) {
    return (
      <main className="shell">
        <nav className="topbar"><Brand /><div className="top-status"><LanguageSelect /><button type="button" className="nav-button" onClick={() => supabase?.auth.signOut({ scope: "local" })}>{t("common.signOut")}</button></div></nav>
        {planError && <p className="error" role="alert">{planError}</p>}
        <Pricing onChoose={async (id) => {
          const { error } = await supabase!.auth.updateUser({ data: { plan: id } });
          setPlanError(error ? "Não consegui guardar a escolha. Tenta de novo." : "");
        }} />
      </main>
    );
  }
  if (session) return <App key={session.user.id} userId={session.user.id} email={session.user.email} createdAt={session.user.created_at} onSignOut={async () => { await supabase?.auth.signOut({ scope: "local" }); }} />;
  if (guest) return <App onSignOut={async () => setGuest(false)} />;
  if (page) return <Auth mode={page} plan={plan} linkError={arrivedWithLinkError} onMode={setPage} onHome={() => setPage(null)} onGuest={() => setGuest(true)} onLegal={setLegal} />;
  return <Landing onSignup={(id) => { setPlan(id); setPage("signup"); }} onLogin={() => setPage("login")} onLegal={setLegal} />;
}
