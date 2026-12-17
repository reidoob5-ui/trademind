import { tx } from "./t.js";

export type PlanId = "basic" | "professional" | "premium";
export type FeatureStatus = "available" | "planned";

export interface PlanFeature {
  text: string;
  /** "available" existe na demonstração atual; "planned" está em desenvolvimento. */
  status: FeatureStatus;
}

export interface Plan {
  id: PlanId;
  name: string;
  /** Preço mensal em dólares americanos. */
  priceUsd: number;
  tagline: string;
  /** Texto de herança, ex.: "Tudo do Básico, mais:". */
  inherits?: string;
  features: PlanFeature[];
  highlighted?: boolean;
}

/**
 * Definição única dos planos. Preços: Básico 10 $, Profissional 22 $, Premium 32 $ por mês.
 * Regra: os planos diferem por funcionalidades de acompanhamento, nunca por promessas
 * de resultados financeiros (ver docs/PRODUCT_GUARDRAILS.md).
 */
export const PLANS: Plan[] = [
  {
    id: "basic",
    name: tx("Básico"),
    priceUsd: 10,
    tagline: tx("Cria o hábito de avaliar-te antes de operar."),
    features: [
      { text: tx("Check-in pré-sessão de 2 minutos"), status: "available" },
      { text: tx("Veredicto de prontidão com os motivos explicados"), status: "available" },
      { text: tx("Alertas de segurança que prevalecem sobre a pontuação"), status: "available" },
      { text: tx("Histórico dos últimos 7 dias"), status: "available" }
    ]
  },
  {
    id: "professional",
    name: tx("Profissional"),
    priceUsd: 22,
    tagline: tx("Percebe os teus padrões ao longo do tempo."),
    inherits: tx("Tudo do Básico, mais:"),
    highlighted: true,
    features: [
      { text: tx("Histórico completo de avaliações"), status: "available" },
      { text: tx("Evolução por área com gráficos"), status: "available" },
      { text: tx("Diário de sessões e cumprimento do plano"), status: "available" },
      { text: tx("Identificação dos teus alertas mais frequentes"), status: "available" }
    ]
  },
  {
    id: "premium",
    name: tx("Premium"),
    priceUsd: 32,
    tagline: tx("Acompanhamento completo da tua disciplina."),
    inherits: tx("Tudo do Profissional, mais:"),
    features: [
      { text: tx("Relatório semanal de disciplina"), status: "available" },
      { text: tx("Limites de risco pessoais com lembrete pré-sessão"), status: "available" },
      { text: tx("Exportação dos teus dados (CSV e PDF)"), status: "available" },
      { text: tx("Suporte prioritário"), status: "planned" }
    ]
  }
];
