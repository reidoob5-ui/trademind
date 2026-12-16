import { t } from "../i18n";

export interface Option {
  label: string;
  value: string;
  words?: RegExp;
}
/** Traduz os rótulos de opções declaradas em constantes (marcados com tx) na altura de as mostrar. */
export const tr = (options: Option[]): Option[] => options.map((o) => ({ ...o, label: t(o.label) }));

export interface Io {
  say: (text: string) => void;
  ask: (text: string, options?: Option[]) => Promise<{ text: string; value?: string }>;
  askMany: (text: string, options: Option[]) => Promise<string[]>;
}

const clean = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Liga o que o trader disse a uma das opções (toque ou voz). */
export function match(text: string, options: Option[]): Option | undefined {
  const c = clean(text);
  return options.find((o) => clean(o.label) === c) ?? options.find((o) => o.words?.test(c)) ?? options.find((o) => c.includes(clean(o.label)));
}

/** Reconhece várias opções numa frase falada, sem obrigar o trader a responder uma de cada vez. */
export function matchMany(text: string, options: Option[]): Option[] {
  const c = clean(text);
  const matches = options.filter((o) => c.includes(clean(o.label)) || !!o.words?.test(c));
  const explicitNone = matches.find((o) => o.value === "none");
  return explicitNone ? [explicitNone] : matches;
}

export async function choose<T extends string>(io: Io, question: string, options: Option[]): Promise<T> {
  let q = question;
  for (;;) {
    const answer = await io.ask(q, options);
    const found = answer.value ?? match(answer.text, options)?.value;
    if (found !== undefined) return found as T;
    q = t("Não apanhei bem. Diz ou toca na opção que está mais perto.");
  }
}

const WORDS: Record<string, number> = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, vinte: 20, trinta: 30, cinquenta: 50, cem: 100, mil: 1000 };

export function parseNumber(text: string): number | null {
  const digits = clean(text).match(/\d{1,3}(?:[ .]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/)?.[0];
  if (digits) return Number(/[ .]\d{3}/.test(digits) ? digits.replace(/[ .]/g, "").replace(",", ".") : digits.replace(",", "."));
  const word = clean(text).split(/\s+/).find((w) => w in WORDS);
  return word ? WORDS[word] : null;
}

export async function number(io: Io, question: string, min: number, max: number, options: Option[] = []): Promise<number> {
  let q = question;
  for (;;) {
    const answer = await io.ask(q, options);
    const n = answer.value !== undefined ? Number(answer.value) : parseNumber(answer.text);
    if (n !== null && n >= min && n <= max) return n;
    q = t("Diz-me um número entre {min} e {max}.", { min, max });
  }
}
