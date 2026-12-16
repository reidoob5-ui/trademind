import { sessionAlerts, type AlertCode } from "./alerts.js";
import { MOODS } from "./mood.js";
import type { Session } from "./management.js";
import { t } from "./t.js";

export interface Pattern {
  kind: "risk" | "strength";
  text: string;
}

/** Procura repetições nos dados do próprio trader. Só mostra com pelo menos 3 casos. */
export function findPatterns(days: { session: Session; followedPlan: boolean | null }[]): Pattern[] {
  const after = new Map<string, { n: number; losses: number }>();
  const hours = new Map<string, { n: number; losses: number }>();
  const add = (map: Map<string, { n: number; losses: number }>, key: string, loss: boolean) => {
    const v = map.get(key) ?? { n: 0, losses: 0 };
    map.set(key, { n: v.n + 1, losses: v.losses + (loss ? 1 : 0) });
  };

  for (const { session } of days) {
    const entries = session.entries.filter((e) => e.outcome !== "draw");
    entries.forEach((e, i) => {
      const before = entries[i - 1]?.mood?.tag;
      if (before) add(after, before, e.outcome === "loss");
      if (e.at) {
        const h = new Date(e.at).getHours();
        add(hours, h < 12 ? "morning" : h < 18 ? "afternoon" : "night", e.outcome === "loss");
      }
    });
  }

  const found: Pattern[] = [];
  for (const [tag, v] of after) {
    if (v.n < 3) continue;
    const name = t(MOODS[tag as keyof typeof MOODS]).toLowerCase();
    if (v.losses / v.n >= 0.6) found.push({ kind: "risk", text: t("Depois de dizeres «{name}», perdeste {losses} de {n} entradas seguintes.", { name, losses: v.losses, n: v.n }) });
    if (v.losses / v.n <= 0.4) found.push({ kind: "strength", text: t("Depois de dizeres «{name}», ganhaste {wins} de {n} entradas seguintes.", { name, wins: v.n - v.losses, n: v.n }) });
  }
  for (const [part, v] of hours) {
    if (v.n >= 5 && v.losses / v.n >= 0.65) found.push({ kind: "risk", text: part === "morning" ? t("De manhã perdeste {losses} de {n} entradas.", { losses: v.losses, n: v.n }) : part === "afternoon" ? t("À tarde perdeste {losses} de {n} entradas.", { losses: v.losses, n: v.n }) : t("À noite perdeste {losses} de {n} entradas.", { losses: v.losses, n: v.n }) });
    if (v.n >= 5 && v.losses / v.n <= 0.35) found.push({ kind: "strength", text: part === "morning" ? t("De manhã ganhaste {wins} de {n} entradas.", { wins: v.n - v.losses, n: v.n }) : part === "afternoon" ? t("À tarde ganhaste {wins} de {n} entradas.", { wins: v.n - v.losses, n: v.n }) : t("À noite ganhaste {wins} de {n} entradas.", { wins: v.n - v.losses, n: v.n }) });
  }
  const clean = days.filter((d) => d.followedPlan === true).length;
  if (clean >= 3) found.push({ kind: "strength", text: t("Já cumpriste o plano em {clean} sessões.", { clean }) });
  return [...found, ...behaviorPatterns(days)];
}


type Day = { session: Session; followedPlan: boolean | null };

/** Padrões de comportamento, a partir das operações reais. Só com pelo menos 3 casos. */
export function behaviorPatterns(days: Day[]): Pattern[] {
  let afterTwo = 0;
  let afterTwoLosses = 0;
  for (const { session } of days) {
    const e = session.entries.filter((x) => x.outcome !== "draw");
    for (let i = 2; i < e.length; i++) {
      if (e[i - 1].outcome === "loss" && e[i - 2].outcome === "loss") {
        afterTwo++;
        if (e[i].outcome === "loss") afterTwoLosses++;
      }
    }
  }
  const found: Pattern[] = [];
  if (afterTwo >= 3 && afterTwoLosses / afterTwo >= 0.6) found.push({ kind: "risk", text: t("Depois de 2 losses seguidos, perdeste a entrada seguinte em {losses} de {n} vezes.", { losses: afterTwoLosses, n: afterTwo }) });
  const n = processStats(days);
  if (n.afterLossOverstakes >= 3) found.push({ kind: "risk", text: t("Aumentaste o valor logo depois de um loss em {n} entradas.", { n: n.afterLossOverstakes }) });
  if (n.entries >= 10 && n.overstakes === 0) found.push({ kind: "strength", text: t("{n} entradas seguidas sem passares o valor do plano.", { n: n.entries }) });
  return found;
}

export interface ProcessStats {
  sessions: number;
  followed: number;
  entries: number;
  overstakes: number;
  afterLossOverstakes: number;
  fastPace: number;
  outsideWindow: number;
  lossStreaks: number;
}

/** Mede o processo (cumprir o plano), nunca o lucro. */
export function processStats(days: Day[]): ProcessStats {
  const count = (list: { code: AlertCode }[], code: AlertCode) => list.filter((a) => a.code === code).length;
  const out: ProcessStats = { sessions: days.length, followed: days.filter((d) => d.followedPlan === true).length, entries: 0, overstakes: 0, afterLossOverstakes: 0, fastPace: 0, outsideWindow: 0, lossStreaks: 0 };
  for (const { session } of days) {
    const alerts = sessionAlerts(session);
    out.entries += session.entries.length;
    out.afterLossOverstakes += count(alerts, "overstake_after_loss");
    out.overstakes += count(alerts, "overstake") + count(alerts, "overstake_after_loss");
    out.fastPace += count(alerts, "pace");
    out.outsideWindow += count(alerts, "outside_window");
    out.lossStreaks += alerts.filter((a) => a.code === "loss_streak" && a.level === "danger").length;
  }
  return out;
}

export interface Focus {
  title: string;
  action: string;
}

/** Uma ou duas coisas concretas para a semana seguinte, escolhidas por regras e não pela IA. */
export function weeklyFocus(days: Day[]): Focus[] {
  const s = processStats(days);
  const list: Focus[] = [];
  if (s.afterLossOverstakes > 0) list.push({ title: t("Não subir depois de um loss"), action: t("Depois de cada loss, lê o valor no ecrã antes de entrar. Só pode ser igual ao plano.") });
  if (s.lossStreaks > 0) list.push({ title: t("Parar numa má sequência"), action: t("Com 3 losses seguidos, fecha a corretora durante 15 minutos antes de decidir seja o que for.") });
  if (s.fastPace > 0) list.push({ title: t("Baixar o ritmo"), action: t("Faz 2 minutos de pausa depois de cada loss. A entrada seguinte só vale se o setup aparecer inteiro.") });
  if (s.outsideWindow > 0) list.push({ title: t("Operar só no teu horário"), action: t("Fora dos horários que combinaste, não abras a plataforma.") });
  if (days.some((d) => d.followedPlan === false)) list.push({ title: t("Cumprir o setup"), action: t("Antes de cada entrada, lê as tuas regras de setup e só entras se todas estiverem presentes.") });
  return list.slice(0, 2);
}
