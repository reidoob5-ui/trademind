import type { Profile, TradeMode } from "./types.js";
import { tx } from "./t.js";

/**
 * Parâmetros por modo. São hipóteses de produto, não critérios validados (guardrail 8):
 * convém ajustá-las com dados de utilizadores reais.
 */
export interface ModeConfig {
  label: string;
  /** Teto da entrada, em % da banca. */
  maxRiskPct: number;
  /** Ritmo acelerado: este número de resultados dentro desta janela de minutos. */
  pace: { count: number; minutes: number };
  /** A partir de quantas entradas na sessão avisa de excesso. */
  overtrade: number;
  payoutLabel: string;
  payoutHelp: string;
  riskLabel: string;
}

export const MODES: Record<TradeMode, ModeConfig> = {
  binary: {
    label: tx("Opções binárias"),
    maxRiskPct: 10,
    pace: { count: 6, minutes: 10 },
    overtrade: 20,
    payoutLabel: tx("Retorno por win (%)"),
    payoutHelp: tx("Quando ganhas, quanto recebes sobre o valor arriscado, em %."),
    riskLabel: tx("Valor da entrada"),
  },
  forex: {
    label: tx("Forex"),
    maxRiskPct: 5,
    pace: { count: 3, minutes: 60 },
    overtrade: 4,
    payoutLabel: tx("Alvo médio (% do risco)"),
    payoutHelp: tx("Quanto ganhas quando o alvo é atingido, em % do que arriscas (200 = risco:retorno 1:2)."),
    riskLabel: tx("Risco por operação"),
  },
};

/** Qualquer valor que não seja "forex" conta como binárias; o valor inválido é recusado em profileErrors. */
export const modeOf = (p: Pick<Profile, "mode">): TradeMode => (p.mode === "forex" ? "forex" : "binary");
export const maxRiskOf = (p: Pick<Profile, "mode">): number => MODES[modeOf(p)].maxRiskPct;
