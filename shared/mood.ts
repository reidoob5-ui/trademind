import { lossesCounted, type Session } from "./management.js";
import type { MoodTag, Outcome } from "./types.js";
import { t, tx } from "./t.js";

export const MOODS: Record<MoodTag, string> = {
  calm: tx("Tranquilo"),
  confident: tx("Confiante"),
  euphoric: tx("Imparável"),
  doubt: tx("Com dúvida"),
  anxious: tx("Nervoso"),
  angry: tx("Irritado"),
  recover: tx("Quero recuperar"),
};

const WORDS: [MoodTag, RegExp][] = [
  ["recover", /recuper|vingar|dobrar|de volta|tenho de ganhar/],
  ["angry", /raiva|irritad|chatead|furios|bravo|injust|porra|merda/],
  ["anxious", /nervos|ansios|medo|trem|apert|tens[oã]|preocup/],
  ["euphoric", /impar[aá]vel|euf[oó]ri|invenc|vou rebentar|f[aá]cil demais/],
  ["doubt", /d[uú]vida|inseg|n[aã]o sei|confus|hesit/],
  ["confident", /confiante|forte|seguro|focad/],
  ["calm", /calm|tranquil|normal|bem|de boa|fixe/],
];

/** Classificação por palavras, usada quando não há IA. A ordem dá prioridade ao risco. */
export function readMood(text: string): MoodTag | null {
  const low = text.toLowerCase();
  if (/\bn[aã]o (estou |me sinto )?(bem|calm|tranquil)/.test(low)) return "anxious";
  return WORDS.find(([, re]) => re.test(low))?.[0] ?? null;
}

/** Sinais de desespero. Prevalecem sobre tudo, com ou sem IA. */
export function soundsHopeless(text: string): boolean {
  return /suic|quero morrer|me matar|matar[- ]me|acabar com (tudo|a minha vida)|n[aã]o aguento mais|sem sa[ií]da|n[aã]o vale a pena viver/i.test(text);
}

export interface Reaction {
  reply: string;
  cooldownMs: number;
  close: boolean;
}

/** O que o companheiro faz perante o sentimento. Decidido por código, não pela IA. */
export function react(tag: MoodTag, outcome: Outcome, session: Session): Reaction {
  const recovering = session.entries.filter((e) => e.mood?.tag === "recover").length + (tag === "recover" ? 1 : 0);
  if (tag === "recover")
    return recovering >= 2
      ? { reply: t("Mano, é a segunda vez. Vou fechar a sessão por ti. Hoje já chega."), cooldownMs: 0, close: true }
      : { reply: t("Ouvi-te. O mercado não te deve nada. Cinco minutos longe do botão, e se voltar essa vontade, eu fecho a sessão."), cooldownMs: 300_000, close: false };
  if (tag === "angry") return { reply: t("Faz sentido estares assim. Raiva e entrada não combinam: levanta, bebe água e respira comigo."), cooldownMs: 180_000, close: false };
  if (tag === "anxious") return { reply: t("Tudo bem sentir isso. Solta os ombros. Só entras se o teu setup aparecer inteiro."), cooldownMs: 90_000, close: false };
  if (tag === "euphoric") return { reply: t("Boa fase, mas é aqui que muita gente devolve tudo. O valor da próxima é o do plano, nem mais um cêntimo."), cooldownMs: 60_000, close: false };
  if (tag === "doubt") return { reply: t("Dúvida é informação. Se não vês a entrada com clareza, não há entrada."), cooldownMs: outcome === "loss" ? 90_000 : 0, close: false };
  const left = Math.max(0, session.rules.stopLosses - lossesCounted(session));
  return {
    reply: outcome === "loss"
      ? left === 0 ? t("Atingiste o limite de losses desta sessão. A sessão terminou: não registes outra entrada.") : t("Reagiste com cabeça. Faltam {left} loss para atingir o limite desta sessão.", { left })
      : t("É assim mesmo. Regista, respira e espera a próxima boa."),
    cooldownMs: outcome === "loss" ? 60_000 : 0,
    close: false,
  };
}
