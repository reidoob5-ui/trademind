import { METHODS, masanielloModel } from "./management.js";
import { MODES, modeOf } from "./modes.js";
import { label } from "./schedule.js";
import type { Profile, StopLossMode } from "./types.js";

/** Como o limite de losses é dito ao trader, igual em todo o lado. */
export function lossLimitText(n: number, mode: StopLossMode = "total"): string {
  const word = n === 1 ? "loss" : "losses";
  if (n === 1) return "1 loss";
  return mode === "consecutive" ? `${n} ${word} seguidos (um win volta a contar do zero)` : `${n} ${word} no total desta sessão (não precisam de ser seguidos)`;
}

export function methodText(p: Profile): string {
  const m = METHODS[p.method].label;
  if (p.method === "soros" || p.method === "paroli") return `${m} (${p.sorosLevels} ${p.sorosLevels === 1 ? "nível" : "níveis"})`;
  if (p.method === "masaniello" && p.masaniello && p.maxEntries) return `${m} (${p.masaniello.wins} wins em ${p.maxEntries} entradas, meta de +${Math.round(masanielloModel(p.maxEntries, p.masaniello.wins, p.payoutPct, p.masaniello.maxLossPct).goalPct * 100) / 100}% e perda máxima de ${p.masaniello.maxLossPct}% no ciclo)`;
  if (p.method === "kelly" && p.kelly) return `${m} (${p.kelly.fraction === 0.5 ? "meio" : "um quarto de"} Kelly, para ${p.kelly.winRatePct}% de acerto)`;
  if (p.method === "custom") return `${m} (${(p.customSteps ?? []).map((x) => `${x}x`).join(", ")} depois de cada win seguido)`;
  return m;
}

export function summary(p: Profile): string {
  const stops = [
    lossLimitText(p.stopLosses, p.stopLossMode),
    p.stopWins ? `${p.stopWins} wins nesta sessão` : "",
    p.profitTargetPct ? `meta de lucro de ${p.profitTargetPct}% da banca inicial desta sessão` : "",
    p.lossLimitPct ? `perda acumulada de ${p.lossLimitPct}% da banca inicial desta sessão` : "",
    p.maxEntries ? `${p.maxEntries} entradas nesta sessão` : "",
  ].filter(Boolean);
  const stake = Math.floor(p.startingBalance * p.riskPct + 1e-6) / 100;
  const when = p.windows?.length ? ` Horários: ${p.windows.map(label).join(" e ")}, até ${p.sessionsPerDay ?? 1} ${(p.sessionsPerDay ?? 1) === 1 ? "sessão" : "sessões"} por dia${p.remind ? ", com lembrete" : ""}.` : ` Até ${p.sessionsPerDay ?? 1} ${(p.sessionsPerDay ?? 1) === 1 ? "sessão" : "sessões"} por dia.`;
  return `${MODES[modeOf(p)].label}. Banca ${p.startingBalance} ${p.currency}, ${methodText(p)}, primeira entrada de ${stake} ${p.currency} (${Math.round(p.riskPct * 100) / 100}%), retorno ${p.payoutPct}%. A sessão para ao atingir primeiro: ${stops.join(" ou ")}.${when}`;
}
