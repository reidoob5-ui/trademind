import { sessionAlerts, type AlertCode } from "./alerts.js";
import { MOODS } from "./mood.js";
import type { Session } from "./management.js";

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
        add(hours, h < 12 ? "de manhã" : h < 18 ? "à tarde" : "à noite", e.outcome === "loss");
      }
    });
  }

  const found: Pattern[] = [];
  for (const [tag, v] of after) {
    if (v.n < 3) continue;
    const name = MOODS[tag as keyof typeof MOODS].toLowerCase();
    if (v.losses / v.n >= 0.6) found.push({ kind: "risk", text: `Depois de dizeres «${name}», perdeste ${v.losses} de ${v.n} entradas seguintes.` });
    if (v.losses / v.n <= 0.4) found.push({ kind: "strength", text: `Depois de dizeres «${name}», ganhaste ${v.n - v.losses} de ${v.n} entradas seguintes.` });
  }
  for (const [part, v] of hours) {
    if (v.n >= 5 && v.losses / v.n >= 0.65) found.push({ kind: "risk", text: `${part[0].toUpperCase()}${part.slice(1)} perdeste ${v.losses} de ${v.n} entradas.` });
    if (v.n >= 5 && v.losses / v.n <= 0.35) found.push({ kind: "strength", text: `${part[0].toUpperCase()}${part.slice(1)} ganhaste ${v.n - v.losses} de ${v.n} entradas.` });
  }
  const clean = days.filter((d) => d.followedPlan === true).length;
  if (clean >= 3) found.push({ kind: "strength", text: `Já cumpriste o plano em ${clean} sessões.` });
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
  if (afterTwo >= 3 && afterTwoLosses / afterTwo >= 0.6) found.push({ kind: "risk", text: `Depois de 2 losses seguidos, perdeste a entrada seguinte em ${afterTwoLosses} de ${afterTwo} vezes.` });
  const n = processStats(days);
  if (n.afterLossOverstakes >= 3) found.push({ kind: "risk", text: `Aumentaste o valor logo depois de um loss em ${n.afterLossOverstakes} entradas.` });
  if (n.entries >= 10 && n.overstakes === 0) found.push({ kind: "strength", text: `${n.entries} entradas seguidas sem passares o valor do plano.` });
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
  if (s.afterLossOverstakes > 0) list.push({ title: "Não subir depois de um loss", action: "Depois de cada loss, lê o valor no ecrã antes de entrar. Só pode ser igual ao plano." });
  if (s.lossStreaks > 0) list.push({ title: "Parar numa má sequência", action: "Com 3 losses seguidos, fecha a corretora durante 15 minutos antes de decidir seja o que for." });
  if (s.fastPace > 0) list.push({ title: "Baixar o ritmo", action: "Faz 2 minutos de pausa depois de cada loss. A entrada seguinte só vale se o setup aparecer inteiro." });
  if (s.outsideWindow > 0) list.push({ title: "Operar só no teu horário", action: "Fora dos horários que combinaste, não abras a plataforma." });
  if (days.some((d) => d.followedPlan === false)) list.push({ title: "Cumprir o setup", action: "Antes de cada entrada, lê as tuas regras de setup e só entras se todas estiverem presentes." });
  return list.slice(0, 2);
}
