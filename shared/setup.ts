import { METHODS, masanielloModel } from "./management.js";
import { MODES, modeOf } from "./modes.js";
import { label } from "./schedule.js";
import { t } from "./t.js";
import type { Profile, StopLossMode } from "./types.js";

/** Como o limite de losses é dito ao trader, igual em todo o lado. */
export function lossLimitText(n: number, mode: StopLossMode = "total"): string {
  if (n === 1) return t("1 loss");
  return mode === "consecutive" ? t("{n} losses seguidos (um win volta a contar do zero)", { n }) : t("{n} losses no total desta sessão (não precisam de ser seguidos)", { n });
}

export function methodText(p: Profile): string {
  const m = METHODS[p.method].label;
  if (p.method === "soros" || p.method === "paroli") return `${m} (${p.sorosLevels === 1 ? t("1 nível") : t("{n} níveis", { n: p.sorosLevels })})`;
  if (p.method === "masaniello" && p.masaniello && p.maxEntries) return m + " (" + t("{wins} wins em {entries} entradas, meta de +{goal}% e perda máxima de {maxLoss}% no ciclo", { wins: p.masaniello.wins, entries: p.maxEntries, goal: Math.round(masanielloModel(p.maxEntries, p.masaniello.wins, p.payoutPct, p.masaniello.maxLossPct).goalPct * 100) / 100, maxLoss: p.masaniello.maxLossPct }) + ")";
  if (p.method === "kelly" && p.kelly) return `${m} (${p.kelly.fraction === 0.5 ? t("meio Kelly, para {rate}% de acerto", { rate: p.kelly.winRatePct }) : t("um quarto de Kelly, para {rate}% de acerto", { rate: p.kelly.winRatePct })})`;
  if (p.method === "custom") return `${m} (${t("{steps} depois de cada win seguido", { steps: (p.customSteps ?? []).map((x) => `${x}x`).join(", ") })})`;
  return m;
}

export function summary(p: Profile): string {
  const stops = [
    lossLimitText(p.stopLosses, p.stopLossMode),
    p.stopWins ? t("{n} wins nesta sessão", { n: p.stopWins }) : "",
    p.profitTargetPct ? t("meta de lucro de {pct}% da banca inicial desta sessão", { pct: p.profitTargetPct }) : "",
    p.lossLimitPct ? t("perda acumulada de {pct}% da banca inicial desta sessão", { pct: p.lossLimitPct }) : "",
    p.maxEntries ? t("{n} entradas nesta sessão", { n: p.maxEntries }) : "",
  ].filter(Boolean);
  const stake = Math.floor(p.startingBalance * p.riskPct + 1e-6) / 100;
  const perDay = p.sessionsPerDay ?? 1;
  const sessions = perDay === 1 ? t("1 sessão") : t("{n} sessões", { n: perDay });
  const when = p.windows?.length
    ? " " + t("Horários: {windows}, até {sessions} por dia{remind}.", { windows: p.windows.map(label).join(t(" e ")), sessions, remind: p.remind ? t(", com lembrete") : "" })
    : " " + t("Até {sessions} por dia.", { sessions });
  return `${t(MODES[modeOf(p)].label)}. ` + t("Banca {balance} {currency}, {method}, primeira entrada de {stake} {currency} ({risk}%), retorno {payout}%. A sessão para ao atingir primeiro: {stops}.", { balance: p.startingBalance, currency: p.currency, method: methodText(p), stake, risk: Math.round(p.riskPct * 100) / 100, payout: p.payoutPct, stops: stops.join(t(" ou ")) }) + when;
}
