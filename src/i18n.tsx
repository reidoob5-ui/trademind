import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Locale = "pt-BR" | "en" | "es";
type Messages = Record<string, string>;

const ptBR: Messages = {
  "landing.enter": "Entrar",
  "landing.titleBefore": "O teu melhor trade",
  "landing.titleEmphasis": "começa antes do gráfico.",
  "landing.copy": "O parceiro de disciplina do trader: ajuda-te a saber quando operar, quanto arriscar e quando parar.",
  "landing.create": "Criar conta: escolher plano",
  "landing.disclaimer": "Não é broker, não dá sinais e não promete lucro.",
  "landing.terms": "Termos de uso",
  "landing.privacy": "Privacidade",
  "landing.step1Title": "1. Conta-me como operas",
  "landing.step1Text": "A falar ou a tocar. Eu organizo o teu plano e a tua gestão.",
  "landing.step2Title": "2. Conversa antes de operar",
  "landing.step2Text": "Vou atrás da pressão que às vezes nem tu notas.",
  "landing.step3Title": "3. Toca win ou loss",
  "landing.step3Text": "Calculo a próxima, pergunto como estás e mostro os teus padrões.",
  "pricing.plans": "PLANOS",
  "pricing.title": "Disciplina ao teu ritmo",
  "pricing.copy": "Escolhe o nível de acompanhamento que faz sentido para ti. Preços mensais em dólares (USD).",
  "pricing.recommended": "Recomendado",
  "pricing.soon": "Em breve",
  "pricing.choose": "Escolher {plan}",
  "pricing.subscriptionSoon": "Subscrição em breve",
  "pricing.note": "As subscrições ainda não estão abertas: escolher um plano agora não cobra nada.",
  "pricing.development": "As funcionalidades marcadas «Em breve» estão em desenvolvimento.",
  "pricing.disclaimer": "O TradeMind não é broker, não fornece sinais de compra ou venda e não promete rentabilidade.",
  "auth.signup": "Criar conta",
  "auth.login": "Entrar",
  "auth.reset": "Recuperar palavra-passe",
  "auth.verify": "Confirma o teu email",
  "auth.home": "Início",
  "auth.name": "Nome",
  "auth.email": "Email",
  "auth.password": "Palavra-passe",
  "auth.atLeast8": "Pelo menos 8 caracteres",
  "auth.newPassword": "Nova palavra-passe",
  "auth.processing": "A processar...",
  "auth.tryGuest": "Experimentar sem conta",
  "auth.unconfigured": "As contas ainda não estão ligadas neste endereço (falta configurar o Supabase).",
  "auth.resend": "Reenviar email",
  "auth.resendIn": "Reenviar em {seconds}s",
  "auth.confirmed": "Já confirmei, entrar",
  "auth.wrongEmail": "Enganei-me no email",
  "auth.createAccount": "Criar a minha conta",
  "auth.sendLink": "Enviar link",
  "auth.forgot": "Esqueci-me da palavra-passe",
  "auth.already": "Já tenho conta",
  "auth.newAccount": "Criar conta nova (escolher plano)",
  "auth.accept": "Li e aceito os termos de uso e a política de privacidade, incluindo o tratamento dos dados sobre como me sinto. Tenho 18 anos ou mais.",
  "common.loading": "A carregar...",
  "common.signOut": "Sair",
  "common.month": "/mês",
  "common.save": "Guardar",
  "language": "Idioma",
  "plan.basic": "Básico", "plan.professional": "Profissional", "plan.premium": "Premium",
  "plan.basic.tagline": "Cria o hábito de avaliar-te antes de operar.",
  "plan.professional.tagline": "Percebe os teus padrões ao longo do tempo.",
  "plan.premium.tagline": "Acompanhamento completo da tua disciplina.",
  "plan.basic.inherits": "",
  "plan.professional.inherits": "Tudo do Básico, mais:",
  "plan.premium.inherits": "Tudo do Profissional, mais:",
};

const en: Messages = {
  "landing.enter": "Sign in",
  "landing.titleBefore": "Your best trade",
  "landing.titleEmphasis": "starts before the chart.",
  "landing.copy": "The trader's discipline partner: helps you decide when to trade, how much to risk, and when to stop.",
  "landing.create": "Create account: choose plan",
  "landing.disclaimer": "Not a broker, does not provide signals, and does not promise profits.",
  "landing.terms": "Terms of use",
  "landing.privacy": "Privacy",
  "landing.step1Title": "1. Tell me how you trade",
  "landing.step1Text": "Speaking or tapping. I organize your plan and risk management.",
  "landing.step2Title": "2. Talk before trading",
  "landing.step2Text": "I look for pressure you may not even notice.",
  "landing.step3Title": "3. Log a win or loss",
  "landing.step3Text": "I calculate the next step, ask how you feel, and show your patterns.",
  "pricing.plans": "PLANS",
  "pricing.title": "Discipline at your pace",
  "pricing.copy": "Choose the level of support that makes sense for you. Monthly prices in US dollars (USD).",
  "pricing.recommended": "Recommended",
  "pricing.soon": "Coming soon",
  "pricing.choose": "Choose {plan}",
  "pricing.subscriptionSoon": "Subscription coming soon",
  "pricing.note": "Subscriptions are not open yet: choosing a plan now does not charge you.",
  "pricing.development": "Features marked «Coming soon» are under development.",
  "pricing.disclaimer": "TradeMind is not a broker, does not provide buy or sell signals, and does not promise profitability.",
  "auth.signup": "Create account",
  "auth.login": "Sign in",
  "auth.reset": "Reset password",
  "auth.verify": "Confirm your email",
  "auth.home": "Home",
  "auth.name": "Name",
  "auth.email": "Email",
  "auth.password": "Password",
  "auth.atLeast8": "At least 8 characters",
  "auth.newPassword": "New password",
  "auth.processing": "Processing...",
  "auth.tryGuest": "Try without an account",
  "auth.unconfigured": "Accounts are not connected on this address yet (Supabase is not configured).",
  "auth.resend": "Resend email",
  "auth.resendIn": "Resend in {seconds}s",
  "auth.confirmed": "I confirmed it; sign in",
  "auth.wrongEmail": "I entered the wrong email",
  "auth.createAccount": "Create my account",
  "auth.sendLink": "Send link",
  "auth.forgot": "Forgot my password",
  "auth.already": "I already have an account",
  "auth.newAccount": "Create a new account (choose plan)",
  "auth.accept": "I have read and accept the terms and privacy policy, including processing of my mood data. I am 18 or older.",
  "common.loading": "Loading...",
  "common.signOut": "Sign out",
  "common.month": "/month",
  "common.save": "Save",
  "language": "Language",
  "plan.basic": "Basic", "plan.professional": "Professional", "plan.premium": "Premium",
  "plan.basic.tagline": "Build the habit of assessing yourself before trading.",
  "plan.professional.tagline": "Understand your patterns over time.",
  "plan.premium.tagline": "Complete support for your discipline.",
  "plan.professional.inherits": "Everything in Basic, plus:",
  "plan.premium.inherits": "Everything in Professional, plus:",
};

const es: Messages = {
  "landing.enter": "Iniciar sesión",
  "landing.titleBefore": "Tu mejor operación",
  "landing.titleEmphasis": "empieza antes del gráfico.",
  "landing.copy": "El compañero de disciplina del trader: te ayuda a decidir cuándo operar, cuánto arriesgar y cuándo parar.",
  "landing.create": "Crear cuenta: elegir plan",
  "landing.disclaimer": "No es broker, no ofrece señales y no promete ganancias.",
  "landing.terms": "Términos de uso",
  "landing.privacy": "Privacidad",
  "landing.step1Title": "1. Cuéntame cómo operas",
  "landing.step1Text": "Hablando o tocando. Organizo tu plan y tu gestión.",
  "landing.step2Title": "2. Conversa antes de operar",
  "landing.step2Text": "Detecto la presión que a veces ni tú notas.",
  "landing.step3Title": "3. Registra una ganancia o pérdida",
  "landing.step3Text": "Calculo el siguiente paso, pregunto cómo estás y muestro tus patrones.",
  "pricing.plans": "PLANES",
  "pricing.title": "Disciplina a tu ritmo",
  "pricing.copy": "Elige el nivel de acompañamiento que tenga sentido para ti. Precios mensuales en dólares estadounidenses (USD).",
  "pricing.recommended": "Recomendado",
  "pricing.soon": "Próximamente",
  "pricing.choose": "Elegir {plan}",
  "pricing.subscriptionSoon": "Suscripción próximamente",
  "pricing.note": "Las suscripciones todavía no están abiertas: elegir un plan ahora no genera ningún cobro.",
  "pricing.development": "Las funciones marcadas «Próximamente» están en desarrollo.",
  "pricing.disclaimer": "TradeMind no es un broker, no ofrece señales de compra o venta y no promete rentabilidad.",
  "auth.signup": "Crear cuenta",
  "auth.login": "Iniciar sesión",
  "auth.reset": "Recuperar contraseña",
  "auth.verify": "Confirma tu email",
  "auth.home": "Inicio",
  "auth.name": "Nombre",
  "auth.email": "Email",
  "auth.password": "Contraseña",
  "auth.atLeast8": "Al menos 8 caracteres",
  "auth.newPassword": "Nueva contraseña",
  "auth.processing": "Procesando...",
  "auth.tryGuest": "Probar sin cuenta",
  "auth.unconfigured": "Las cuentas todavía no están conectadas en esta dirección (falta configurar Supabase).",
  "auth.resend": "Reenviar email",
  "auth.resendIn": "Reenviar en {seconds}s",
  "auth.confirmed": "Ya confirmé, iniciar sesión",
  "auth.wrongEmail": "Me equivoqué de email",
  "auth.createAccount": "Crear mi cuenta",
  "auth.sendLink": "Enviar enlace",
  "auth.forgot": "Olvidé mi contraseña",
  "auth.already": "Ya tengo una cuenta",
  "auth.newAccount": "Crear una cuenta nueva (elegir plan)",
  "auth.accept": "He leído y acepto los términos y la política de privacidad, incluido el tratamiento de mis datos sobre cómo me siento. Tengo 18 años o más.",
  "common.loading": "Cargando...",
  "common.signOut": "Salir",
  "common.month": "/mes",
  "common.save": "Guardar",
  "language": "Idioma",
  "plan.basic": "Básico", "plan.professional": "Profesional", "plan.premium": "Premium",
  "plan.basic.tagline": "Crea el hábito de evaluarte antes de operar.",
  "plan.professional.tagline": "Comprende tus patrones con el tiempo.",
  "plan.premium.tagline": "Acompañamiento completo de tu disciplina.",
  "plan.professional.inherits": "Todo lo incluido en Básico, más:",
  "plan.premium.inherits": "Todo lo incluido en Profesional, más:",
};

const catalogs: Record<Locale, Messages> = { "pt-BR": ptBR, en, es };
export const SUPPORTED_LOCALES: Locale[] = ["pt-BR", "en", "es"];

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
  formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
  formatCurrency: (value: number, currency?: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function browserLocale(): Locale {
  const browser = navigator.languages?.[0] ?? navigator.language ?? "pt-BR";
  if (browser.toLowerCase().startsWith("es")) return "es";
  if (browser.toLowerCase().startsWith("en")) return "en";
  return "pt-BR";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => {
    try {
      const saved = localStorage.getItem("trademind.locale") as Locale | null;
      if (saved && SUPPORTED_LOCALES.includes(saved)) return saved;
    } catch { /* Storage may be unavailable. */ }
    return browserLocale();
  });

  useEffect(() => {
    document.documentElement.lang = locale;
    const description = document.querySelector('meta[name="description"]');
    const title = {
      "pt-BR": "TradeMind — Clareza antes de cada trade",
      en: "TradeMind — Clarity before every trade",
      es: "TradeMind — Claridad antes de cada operación",
    }[locale];
    document.title = title;
    description?.setAttribute("content", {
      "pt-BR": "TradeMind — avalia a tua prontidão antes de operar.",
      en: "TradeMind — assess your readiness before trading.",
      es: "TradeMind — evalúa tu preparación antes de operar.",
    }[locale]);
    try { localStorage.setItem("trademind.locale", locale); } catch { /* Session-only locale. */ }
  }, [locale]);

  const value = useMemo<I18nValue>(() => ({
    locale,
    setLocale,
    t: (key, values) => {
      let text = catalogs[locale][key] ?? catalogs["pt-BR"][key] ?? key;
      if (values) for (const [name, replacement] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(replacement));
      return text;
    },
    formatDate: (value, options) => new Intl.DateTimeFormat(locale, options).format(typeof value === "string" ? new Date(value) : value),
    formatCurrency: (value, currency = "USD") => new Intl.NumberFormat(locale, { style: "currency", currency }).format(value),
  }), [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within I18nProvider");
  return context;
}

export function LanguageSelect() {
  const { locale, setLocale, t } = useI18n();
  return (
    <label className="language-select" aria-label={t("language")}>
      <span className="sr-only">{t("language")}</span>
      <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
        <option value="pt-BR">Português</option>
        <option value="en">English</option>
        <option value="es">Español</option>
      </select>
    </label>
  );
}
