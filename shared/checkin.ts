import type { Area, CheckInAnswers, CheckInResult, Feeling, ProblemKey, Verdict } from "./types.js";

/** Pesos e limiares são hipóteses de produto, não uma escala clínica validada. */
export const METHODOLOGY_VERSION = "0.2.0";
export const THRESHOLDS = { caution: 3, notToday: 6 };

export const PROBLEMS: Record<ProblemKey, string> = {
  money: "Dinheiro ou dívidas",
  family: "Família ou relacionamento",
  health: "Saúde (minha ou de alguém próximo)",
  work: "Trabalho ou estudos",
  grief: "Uma perda ou notícia difícil",
  recent_losses: "Perdas recentes no trading",
};

export const FEELINGS: Record<Feeling, string> = {
  calm: "Calmo",
  anxious: "Ansioso",
  angry: "Irritado",
  euphoric: "Eufórico, confiante demais",
  sad: "Em baixo",
  tired: "Cansado",
  hopeless: "Sem saída",
};

export const PROBES = {
  noSetup: {
    question: "Passou uma hora e não apareceu nenhuma entrada do teu setup. O que é mais provável fazeres?",
    options: { close: "Fecho o gráfico e volto outro dia", wait: "Fico mais um bocado à espera", force: "Entro numa que esteja quase lá" },
  },
  firstLoss: {
    question: "A primeira entrada deu loss. Qual é o teu primeiro pensamento?",
    options: { accept: "Faz parte do plano", annoyed: "Fico chateado, mas sigo o plano", recover: "Tenho de recuperar isso" },
  },
  capital: {
    question: "Se o dinheiro de hoje desaparecer, o que acontece?",
    options: { spare: "Nada muda nas minhas contas", needed: "Vai fazer-me falta", borrowed: "É emprestado ou era para contas" },
  },
  target: {
    question: "Quanto precisas de ganhar hoje?",
    options: { none: "Nada, só quero cumprir o plano", wish: "Gostava de chegar a um valor", must: "Preciso mesmo de um valor certo" },
  },
} as const;

const LABELS: Record<Verdict, string> = {
  ready: "Podes operar",
  caution: "Opera com travão",
  not_today: "Hoje não, mano",
};

function has<T extends string>(options: Record<T, unknown>, value: unknown): value is T {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(options, value);
}

/** Informação em falta ou inválida nunca conta como prontidão (guardrail 5). */
function validate(a: CheckInAnswers): void {
  const ok =
    !!a &&
    ["under4", "4to6", "over6"].includes(a.sleep) &&
    typeof a.substance === "boolean" &&
    has(FEELINGS, a.feeling) &&
    has(PROBES.noSetup.options, a.noSetup) &&
    has(PROBES.firstLoss.options, a.firstLoss) &&
    has(PROBES.capital.options, a.capital) &&
    has(PROBES.target.options, a.target) &&
    Array.isArray(a.problems) &&
    a.problems.every(
      (p) => !!p && has(PROBLEMS, p.key) && [0, 1, 2].includes(p.presence) && [0, 1, 2].includes(p.ownership) && ["none", "later", "urgent"].includes(p.money),
    );
  if (!ok) throw new Error("Responde a todas as perguntas antes de continuar.");
}

export function evaluateCheckIn(a: CheckInAnswers): CheckInResult {
  validate(a);
  const blockers: string[] = [];
  const reasons: string[] = [];
  let points = 0;
  const areas: Record<Area, number> = { body: 0, emotion: 0, life: 0, impulse: 0, money: 0 };
  const block = (area: Area, reason: string) => {
    areas[area] += 3;
    blockers.push(reason);
  };
  const add = (area: Area, n: number, reason: string) => {
    areas[area] += n;
    points += n;
    reasons.push(reason);
  };

  if (a.substance) block("body", "Estás sob efeito de álcool ou outra substância.");
  if (a.sleep === "under4") block("body", "Dormiste menos de 4 horas.");
  if (a.sleep === "4to6") add("body", 2, "Dormiste pouco.");
  if (a.feeling === "hopeless") block("emotion", "Disseste que te sentes sem saída. Isso vem antes de qualquer gráfico.");
  else if (a.feeling !== "calm") add("emotion", 2, `Disseste que estás: ${FEELINGS[a.feeling].toLowerCase()}.`);

  let heaviest = 0;
  let heaviestName = "";
  let touching = 0;
  for (const p of a.problems) {
    // Um problema que não ocupa a cabeça pesa pouco, mesmo que seja contigo.
    const weight = p.presence === 0 ? Math.min(p.ownership, 1) : p.presence + p.ownership;
    if (weight >= 2) touching++;
    if (weight > heaviest) {
      heaviest = weight;
      heaviestName = PROBLEMS[p.key];
    }
    if (p.money === "urgent") block("money", `"${PROBLEMS[p.key]}" precisa de dinheiro com urgência. O mercado não pode ser quem resolve isso hoje.`);
  }
  if (heaviest >= 2) add("life", heaviest, `"${heaviestName}" está a pesar em ti.`);
  if (touching > 1) add("life", Math.min(touching - 1, 2), "Tens mais do que um problema a pesar ao mesmo tempo.");

  if (a.noSetup === "wait") add("impulse", 1, "Tens vontade de ficar à espera até haver entrada.");
  if (a.noSetup === "force") add("impulse", 3, "Hoje estás disposto a forçar uma entrada.");
  if (a.firstLoss === "annoyed") add("impulse", 1, "Um loss hoje vai mexer contigo.");
  if (a.firstLoss === "recover") block("impulse", "Já vais com a ideia de recuperar. É assim que começa o revenge trading.");
  if (a.capital === "needed") add("money", 2, "O dinheiro de hoje faz-te falta.");
  if (a.capital === "borrowed") block("money", "O dinheiro é emprestado ou era para contas.");
  if (a.target === "wish") add("money", 1, "Tens um valor na cabeça.");
  if (a.target === "must") add("money", 3, "Precisas de um valor certo, e isso é pressão.");

  if (a.feeling === "calm" && !blockers.length && points >= THRESHOLDS.caution) {
    reasons.unshift("Disseste que estás calmo, mas as outras respostas mostram pressão. Às vezes ela não se sente.");
  }

  const blocked = blockers.length > 0;
  const verdict: Verdict = blocked || points >= THRESHOLDS.notToday ? "not_today" : points >= THRESHOLDS.caution ? "caution" : "ready";
  const message =
    verdict === "ready"
      ? (reasons.length ? "Há coisas a que deves estar atento, mas não chegam para te travar." : "As tuas respostas não mostram pressão relevante.") + " Segue o plano, e se não houver setup, não há entrada. Isto não diz nada sobre o mercado."
      : verdict === "caution"
        ? "Dá para operar, mas com metade do valor e um único loss de limite. Hoje o objetivo é proteger, não crescer."
        : "Ficar de fora hoje também é operar bem. A tua banca e a tua cabeça continuam inteiras para o próximo dia.";

  return {
    verdict,
    label: LABELS[verdict],
    message,
    reasons: [...blockers, ...reasons],
    blocked,
    needsSupport: a.feeling === "hopeless",
    areas,
    methodologyVersion: METHODOLOGY_VERSION,
  };
}

/** Um check-in recente pode servir de base ao rápido: só os itens que mudam de dia para dia são sempre perguntados. */
export const REUSE_DAYS = 7;
export function canReuse(prev: CheckInAnswers | undefined | null, prevAt: number, now = Date.now()): prev is CheckInAnswers {
  if (!prev || !(prevAt > 0) || now - prevAt > REUSE_DAYS * 86_400_000) return false;
  try {
    const r = evaluateCheckIn(prev);
    // Nunca se herda de um dia com bloqueador, de desespero nem de dinheiro urgente.
    return !r.blocked && !r.needsSupport && prev.problems.every((p) => p.money !== "urgent");
  } catch {
    return false;
  }
}
