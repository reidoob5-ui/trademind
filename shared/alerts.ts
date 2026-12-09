import type { Entry, Session } from "./management.js";
import { MODES, modeOf } from "./modes.js";
import { toMin } from "./schedule.js";
import type { MoodTag, Outcome } from "./types.js";

export type AlertCode = "overstake" | "overstake_after_loss" | "pace" | "loss_streak" | "outside_window" | "overtrade";
export interface SessionAlert {
  level: "warn" | "danger";
  code: AlertCode;
  text: string;
}

const money = (n: number, cur: string) => `${(Math.round(n * 100) / 100).toFixed(2)} ${cur}`;
const played = (s: Session) => s.entries.map((e, index) => ({ e, index })).filter(({ e }) => e.outcome !== "draw");

/** Alertas que dizem respeito à entrada `index`. Calculados só com os dados da sessão, nunca pela IA. */
export function entryAlerts(s: Session, index: number): SessionAlert[] {
  const e: Entry | undefined = s.entries[index];
  if (!e) return [];
  const cfg = MODES[modeOf(s.rules)];
  const cur = s.rules.currency;
  const out: SessionAlert[] = [];
  const before = played(s).filter((x) => x.index < index);
  const prev = before[before.length - 1]?.e;

  if (e.planned !== undefined && e.planned > 0 && e.stake > e.planned * 1.01 + 0.005) {
    out.push(
      prev?.outcome === "loss"
        ? { level: "danger", code: "overstake_after_loss", text: `Depois de um loss entraste com ${money(e.stake, cur)} e o plano mandava ${money(e.planned, cur)}. Aumentar para recuperar é assim que começa o martingale. A próxima volta ao valor do plano.` }
        : { level: "warn", code: "overstake", text: `Entraste com ${money(e.stake, cur)} e o plano mandava ${money(e.planned, cur)}. Se foi de propósito, pergunta-te porquê.` },
    );
  }

  if (e.outcome !== "draw") {
    let streak = 0;
    const seq = [...before.map((x) => x.e), e];
    for (let i = seq.length - 1; i >= 0 && seq[i].outcome === "loss"; i--) streak++;
    if (streak === 2) out.push({ level: "warn", code: "loss_streak", text: "Dois losses seguidos. Respira antes da próxima e confere o teu setup." });
    if (streak >= 3) out.push({ level: "danger", code: "loss_streak", text: `${streak} losses seguidos. Este é o momento em que mais se decide mal: para e levanta-te do ecrã.` });
  }

  if (e.at) {
    const window = cfg.pace.minutes * 60_000;
    const recent = s.entries.filter((x, i) => i <= index && x.at && e.at! - x.at < window).length;
    if (recent >= cfg.pace.count)
      out.push({ level: "warn", code: "pace", text: `${recent} resultados em ${cfg.pace.minutes} minutos. O ritmo está acelerado: faz uma pausa antes da próxima.` });
    const ws = s.rules.windows ?? [];
    if (ws.length) {
      const d = new Date(e.at);
      const m = d.getHours() * 60 + d.getMinutes();
      if (!ws.some((w) => toMin(w.start) <= m && m < toMin(w.end))) out.push({ level: "warn", code: "outside_window", text: "Esta entrada foi fora dos horários que combinaste contigo." });
    }
  }

  if (index + 1 === cfg.overtrade) out.push({ level: "warn", code: "overtrade", text: `Já vais em ${cfg.overtrade} entradas nesta sessão. Mais entradas raramente é melhor: pergunta-te se ainda estás a seguir o setup.` });
  return out;
}

export const sessionAlerts = (s: Session): SessionAlert[] => s.entries.flatMap((_, i) => entryAlerts(s, i));

/** Só depois de um loss, ou de uma sequência de wins que pode virar euforia, vale a pena perguntar como o trader se sente. */
export function shouldAskMood(s: Session): boolean {
  const last = s.entries[s.entries.length - 1];
  if (!last || last.outcome === "draw") return false;
  if (last.outcome === "loss") return true;
  let wins = 0;
  for (let i = s.entries.length - 1; i >= 0 && s.entries[i].outcome === "win"; i--) wins++;
  return wins >= 3;
}

/** Poucas opções, para responder com um toque. */
export function quickMoods(outcome: Outcome): MoodTag[] {
  return outcome === "win" ? ["calm", "confident", "euphoric"] : ["calm", "doubt", "angry", "recover"];
}
