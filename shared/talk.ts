import { health } from "./bank.js";
import type { BankEvent } from "./bank.js";
import { METHODS } from "./management.js";
import { modeOf } from "./modes.js";
import { behaviorPatterns } from "./patterns.js";
import { tx } from "./t.js";
import type { Profile } from "./types.js";

export const TALK_SUPPORT = tx("Mano, para tudo. Não carregues isso sozinho: liga agora a alguém de confiança. Se sentes que podes fazer mal a ti próprio, vai a um hospital ou pede a alguém que fique contigo.");

export const TALK_STARTERS = [tx("Estou com vontade de recuperar uma perda"), tx("Como me preparo para a sessão de hoje?"), tx("Fiquei eufórico depois de ganhar"), tx("Não consigo parar de pensar no mercado")];

/** Resumo curto do trader para a conversa livre. Sem saldo nem valores em dinheiro: só plano, hábitos e estado. */
export function talkContext(profile: Profile | null, days: Parameters<typeof health>[0] & Parameters<typeof behaviorPatterns>[0], bank: BankEvent[]): string {
  const parts: string[] = [];
  if (profile) {
    parts.push(`opera ${modeOf(profile) === "forex" ? "forex" : "opções binárias"}`, `gestão: ${METHODS[profile.method].label}`, `limite de ${profile.stopLosses} loss${profile.stopLosses === 1 ? "" : "es"} ${profile.stopLossMode === "consecutive" ? "seguidos" : "no total"} por sessão`);
    if (profile.lossLimitPct) parts.push(`limite financeiro opcional de ${profile.lossLimitPct}% da banca inicial por sessão`);
    if (profile.windows?.length) parts.push(`horários: ${profile.windows.map((w) => `${w.start}-${w.end}`).join(", ")}`);
  }
  const state = health(days, bank);
  if (state && state.level !== "ok") parts.push(`banca em estado ${state.level} (queda de ${Math.round(state.drawdownPct)}% do pico)`);
  const patterns = behaviorPatterns(days).slice(0, 3).map((p) => p.text);
  if (patterns.length) parts.push(`padrões observados: ${patterns.join(" | ")}`);
  return parts.join("; ").slice(0, 1500);
}
