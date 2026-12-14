/**
 * Línguas da app. O português é a língua-fonte: o texto em português é a própria chave,
 * por isso `t("Entrar")` devolve "Entrar" em PT e a tradução nas outras. Se faltar a
 * tradução, aparece o português (nunca uma chave vazia).
 */
export const LANGS = [
  { id: "pt", name: "Português", locale: "pt-PT", dir: "ltr" },
  { id: "en", name: "English", locale: "en-GB", dir: "ltr" },
  { id: "es", name: "Español", locale: "es-ES", dir: "ltr" },
  { id: "fr", name: "Français", locale: "fr-FR", dir: "ltr" },
  { id: "ar", name: "العربية", locale: "ar", dir: "rtl" },
  { id: "ru", name: "Русский", locale: "ru-RU", dir: "ltr" },
] as const;
export type LangId = (typeof LANGS)[number]["id"];

const KEY = "tm_lang";
let dict: Record<string, string> = {};
let current: LangId = "pt";

const isLang = (v: unknown): v is LangId => LANGS.some((l) => l.id === v);

/** Língua guardada, senão a do navegador (se for uma das nossas), senão inglês. */
export function detectLang(): LangId {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLang(saved)) return saved;
  } catch { /* sem armazenamento */ }
  const wanted = (typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : []).map((l) => l.slice(0, 2).toLowerCase());
  return (wanted.find(isLang) as LangId | undefined) ?? "en";
}

const loaders: Record<Exclude<LangId, "pt">, () => Promise<{ default: Record<string, string> }>> = {
  en: () => import("./en"),
  es: () => import("./es"),
  fr: () => import("./fr"),
  ar: () => import("./ar"),
  ru: () => import("./ru"),
};

/** Carrega o dicionário e ajusta <html lang dir>. Chamar uma vez antes de desenhar a app. */
export async function initLang(): Promise<LangId> {
  current = detectLang();
  dict = current === "pt" ? {} : (await loaders[current]().catch(() => ({ default: {} }))).default;
  const meta = LANGS.find((l) => l.id === current)!;
  document.documentElement.lang = current;
  document.documentElement.dir = meta.dir;
  return current;
}

export const lang = () => current;
export const locale = () => LANGS.find((l) => l.id === current)!.locale;

/** Muda a língua e recarrega: é o jeito mais simples de garantir que tudo muda de uma vez. */
export function setLang(id: LangId) {
  try { localStorage.setItem(KEY, id); } catch { /* ignora */ }
  window.location.reload();
}

/** Traduz um texto em português. `{nome}` é substituído pelos valores de `vars`. */
export function t(pt: string, vars?: Record<string, string | number>): string {
  const text = dict[pt] ?? pt;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : text;
}
