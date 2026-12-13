import { useEffect, useState, type FormEvent } from "react";
import Brand from "../Brand";
import { PLANS } from "../../shared/plans";
import { supabase } from "../lib/supabase";
import { LEGAL_VERSION } from "../../shared/legal";
import type { LegalPage } from "./Legal";

export type AuthMode = "signup" | "login" | "reset" | "verify";

const TITLES: Record<AuthMode, string> = { signup: "Criar conta", login: "Entrar", reset: "Recuperar palavra-passe", verify: "Confirma o teu email" };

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

export default function Auth({ mode, plan, linkError, onMode, onHome, onGuest, onLegal }: Props) {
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
        <button type="button" className="nav-button" onClick={onHome}>Início</button>
      </nav>
      <section className="panel auth">
        <h2>{TITLES[mode]}</h2>
        {mode === "signup" && plan && <p className="small">Plano escolhido: <b>{PLANS.find((p) => p.id === plan)?.name}</b> · <button type="button" className="inline-link" onClick={onHome}>mudar</button></p>}
        {!supabase ? (
          <>
            <p className="notice">As contas ainda não estão ligadas neste endereço (falta configurar o Supabase).</p>
            <button type="button" className="primary-button" onClick={onGuest}>Experimentar sem conta</button>
          </>
        ) : mode === "verify" ? (
          <>
            <p className="lead">Enviámos um link para <b>{email}</b>. Abre o email e toca no link para ativar a conta. Vê também a pasta de spam.</p>
            <p className="small">Se já tinhas conta com este email, não chega nada: usa «Entrar».</p>
            {error && <p className="error" role="alert">{error}</p>}
            {info && <p className="notice" role="status">{info}</p>}
            <button type="button" className="primary-button" onClick={resend} disabled={wait > 0}>{wait > 0 ? `Reenviar em ${wait}s` : "Reenviar email"}</button>
            <button type="button" className="link-button" onClick={() => go("login")}>Já confirmei, entrar</button>
            <button type="button" className="link-button" onClick={() => go("signup")}>Enganei-me no email</button>
          </>
        ) : (
          <>
            <form onSubmit={submit}>
              {mode === "signup" && <label className="field"><span>Nome</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} /></label>}
              <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
              {mode !== "reset" && <label className="field"><span>Palavra-passe</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 8 : undefined} /></label>}
              {mode === "signup" && (
                <label className="field check">
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                  <span>Li e aceito os <button type="button" className="inline-link" onClick={() => onLegal("terms")}>termos de uso</button> e a <button type="button" className="inline-link" onClick={() => onLegal("privacy")}>política de privacidade</button>, incluindo o tratamento dos dados sobre como me sinto. Tenho 18 anos ou mais. Sei que o TradeMind não é corretora, não dá sinais e não promete lucro.</span>
                </label>
              )}
              {error && <p className="error" role="alert">{error}</p>}
              {info && <p className="notice" role="status">{info}</p>}
              <button type="submit" className="primary-button" disabled={busy}>{busy ? "A processar..." : mode === "signup" ? "Criar a minha conta" : mode === "login" ? "Entrar" : "Enviar link"}</button>
            </form>
            {mode === "login" && <button type="button" className="link-button" onClick={() => go("reset")}>Esqueci-me da palavra-passe</button>}
            <button type="button" className="link-button" onClick={() => (mode === "signup" ? go("login") : plan ? go("signup") : onHome())}>{mode === "signup" ? "Já tenho conta" : "Criar conta nova (escolher plano)"}</button>
          </>
        )}
      </section>
    </main>
  );
}

export function NewPassword({ onDone }: { onDone: () => void }) {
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
      <nav className="topbar"><Brand /></nav>
      <section className="panel auth">
        <h2>Nova palavra-passe</h2>
        <form onSubmit={submit}>
          <label className="field"><span>Pelo menos 8 caracteres</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit" className="primary-button" disabled={busy}>Guardar</button>
        </form>
      </section>
    </main>
  );
}
