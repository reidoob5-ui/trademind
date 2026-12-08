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
  return found;
}
