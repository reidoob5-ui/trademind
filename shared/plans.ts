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
    name: "Básico",
    priceUsd: 10,
    tagline: "Cria o hábito de avaliar-te antes de operar.",
    features: [
      { text: "Check-in pré-sessão de 2 minutos", status: "available" },
      { text: "Veredicto de prontidão com os motivos explicados", status: "available" },
      { text: "Alertas de segurança que prevalecem sobre a pontuação", status: "available" },
      { text: "Histórico dos últimos 7 dias", status: "available" }
    ]
  },
  {
    id: "professional",
    name: "Profissional",
    priceUsd: 22,
    tagline: "Percebe os teus padrões ao longo do tempo.",
    inherits: "Tudo do Básico, mais:",
    highlighted: true,
    features: [
      { text: "Histórico completo de avaliações", status: "available" },
      { text: "Evolução por área com gráficos", status: "available" },
      { text: "Diário de sessões e cumprimento do plano", status: "available" },
      { text: "Identificação dos teus alertas mais frequentes", status: "available" }
    ]
  },
  {
    id: "premium",
    name: "Premium",
    priceUsd: 32,
    tagline: "Acompanhamento completo da tua disciplina.",
    inherits: "Tudo do Profissional, mais:",
    features: [
      { text: "Relatório semanal de disciplina", status: "available" },
      { text: "Limites de risco pessoais com lembrete pré-sessão", status: "available" },
      { text: "Exportação dos teus dados (CSV e PDF)", status: "available" },
      { text: "Suporte prioritário", status: "planned" }
    ]
  }
];
