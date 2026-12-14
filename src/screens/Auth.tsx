import { useEffect, useState, type FormEvent } from "react";
import Brand from "../Brand";
import { PLANS } from "../../shared/plans";
import { supabase } from "../lib/supabase";
import { LEGAL_VERSION } from "../../shared/legal";
import type { LegalPage } from "./Legal";
import { LanguageSelect, useI18n } from "../i18n";

export type AuthMode = "signup" | "login" | "reset" | "verify";

function explain(error: { code?: string; message: string }): string {
  const known: Record<string, string> = {
    invalid_credentials: "Email ou palavra-passe errados.",
    weak_password: "Palavra-passe fraca. Usa pelo menos 8 caracteres, misturando letras e números.",
    same_password: "A nova palavra-passe tem de ser diferente da anterior.",
    over_email_send_rate_limit: "Enviámos emails demais há pouco. Espera uns minutos e tenta de novo.",
    over_request_rate_limit: "Muitas tentativas. Espera um pouco.",
    email_address_not_authorized: "O envio de emails ainda não está aberto para este endereço.",
    user_already_exists: "Já existe uma conta com este email. Usa «Entrar».",
  };
  return known[error.code ?? ""] ?? `Não foi possível concluir: ${error.message}`;
}

interface Props {
  onLegal: (page: LegalPage) => void;
  mode: AuthMode;
  plan: string | null;
  linkError: boolean;
  onMode: (m: AuthMode) => void;
  onHome: () => void;
  onGuest: () => void;
}

export default function Auth({ mode, plan, linkError, onMode, onHome, onGuest }: Props) {
  const { t } = useI18n();
  const [agreed, setAgreed] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(linkError ? "O link do email expirou ou já foi usado. Entra, ou pede um novo." : "");
  const [info, setInfo] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const go = (next: AuthMode) => {
    setError("");
    setInfo("");
    setPassword("");
    onMode(next);
  };
  const redirect = { emailRedirectTo: window.location.origin };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (mode === "signup") {
        if (!plan) return onHome();
        if (!agreed) return setError("Para criar a conta, aceita os termos de uso e a política de privacidade e confirma que tens 18 anos ou mais.");
        const { data, error } = await supabase.auth.signUp({ email, password, options: { ...redirect, data: { name: name.trim(), plan, terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString() } } });
        if (error) return setError(explain(error));
        // Sem sessão = o Supabase está à espera da confirmação do email.
        if (!data.session) {
          go("verify");
          setWait(60);
        }
      } else if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error?.code === "email_not_confirmed") return go("verify");
        if (error) setError(explain(error));
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
        if (error) return setError(explain(error));
        setInfo("Se existir conta com este email, vais receber um link para mudar a palavra-passe.");
      }
    } catch {
      setError("Sem ligação. Verifica a internet e tenta de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!supabase) return;
    setError("");
    const { error } = await supabase.auth.resend({ type: "signup", email, options: redirect });
    if (error) return setError(explain(error));
    setInfo("Enviámos de novo.");
    setWait(60);
  }

  return (
    <main className="shell">
      <nav className="topbar">
        <Brand />
        <div className="top-status">
          <LanguageSelect />
          <button type="button" className="nav-button" onClick={onHome}>{t("auth.home")}</button>
        </div>
      </nav>
      <section className="panel auth">
        <h2>{t(`auth.${mode}`)}</h2>
        {mode === "signup" && plan && <p className="small">Plano escolhido: <b>{PLANS.find((p) => p.id === plan)?.name}</b> · <button type="button" className="inline-link" onClick={onHome}>mudar</button></p>}
        {!supabase ? (
          <>
            <p className="notice">{t("auth.unconfigured")}</p>
            <button type="button" className="primary-button" onClick={onGuest}>{t("auth.tryGuest")}</button>
          </>
        ) : mode === "verify" ? (
          <>
            <p className="lead">Enviámos um link para <b>{email}</b>. Abre o email e toca no link para ativar a conta. Vê também a pasta de spam.</p>
            <p className="small">Se já tinhas conta com este email, não chega nada: usa «Entrar».</p>
            {error && <p className="error" role="alert">{error}</p>}
            {info && <p className="notice" role="status">{info}</p>}
            <button type="button" className="primary-button" onClick={resend} disabled={wait > 0}>{wait > 0 ? t("auth.resendIn", { seconds: wait }) : t("auth.resend")}</button>
            <button type="button" className="link-button" onClick={() => go("login")}>{t("auth.confirmed")}</button>
            <button type="button" className="link-button" onClick={() => go("signup")}>{t("auth.wrongEmail")}</button>
          </>
        ) : (
          <>
            <form onSubmit={submit}>
              {mode === "signup" && <label className="field"><span>{t("auth.name")}</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} /></label>}
              <label className="field"><span>{t("auth.email")}</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
              {mode !== "reset" && <label className="field"><span>{t("auth.password")}</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 8 : undefined} /></label>}
              {mode === "signup" && (
                <label className="field check">
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                  <span>{t("auth.accept")}</span>
                </label>
              )}
              {error && <p className="error" role="alert">{error}</p>}
              {info && <p className="notice" role="status">{info}</p>}
              <button type="submit" className="primary-button" disabled={busy}>{busy ? t("auth.processing") : mode === "signup" ? t("auth.createAccount") : mode === "login" ? t("auth.login") : t("auth.sendLink")}</button>
            </form>
            {mode === "login" && <button type="button" className="link-button" onClick={() => go("reset")}>{t("auth.forgot")}</button>}
            <button type="button" className="link-button" onClick={() => (mode === "signup" ? go("login") : plan ? go("signup") : onHome())}>{mode === "signup" ? t("auth.already") : t("auth.newAccount")}</button>
          </>
        )}
      </section>
    </main>
  );
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(explain(error));
    else onDone();
  }

  return (
    <main className="shell">
      <nav className="topbar"><Brand /><LanguageSelect /></nav>
      <section className="panel auth">
        <h2>{t("auth.newPassword")}</h2>
        <form onSubmit={submit}>
          <label className="field"><span>{t("auth.atLeast8")}</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit" className="primary-button" disabled={busy}>{t("common.save")}</button>
        </form>
      </section>
    </main>
  );
}
