import { balanceOf, type Session } from "./management.js";
import { t, tx } from "./t.js";

export type BankReason = "deposit" | "reload_after_loss" | "outside_loss" | "outside_gain" | "withdrawal" | "correction";
export interface BankEvent {
  at: number;
  from: number;
  to: number;
  reason: BankReason;
}
type D = { session: Session; startedAt: number };

export const REASONS_DOWN: { value: BankReason; label: string }[] = [
  { value: "outside_loss", label: tx("Perdi a operar sem abrir a app") },
  { value: "withdrawal", label: tx("Levantei dinheiro") },
  { value: "correction", label: tx("Enganei-me no valor") },
];
export const REASONS_UP: { value: BankReason; label: string }[] = [
  { value: "reload_after_loss", label: tx("Recarreguei porque perdi") },
  { value: "deposit", label: tx("Depósito planeado") },
  { value: "outside_gain", label: tx("Ganhei a operar sem abrir a app") },
  { value: "correction", label: tx("Enganei-me no valor") },
];
/** Razões que mostram operar fora do plano ou sob pressão: a sessão seguinte abre em modo cautela. */
export const CAUTION_REASONS: BankReason[] = ["reload_after_loss", "outside_loss"];

const endAt = (d: D) => d.session.entries[d.session.entries.length - 1]?.at ?? d.startedAt;

/** A banca que a app tem guardada: fim da última sessão ou o último acerto manual, o que for mais recente. */
export function expectedBank(days: D[], events: BankEvent[]): number | null {
  const day = [...days].sort((a, b) => endAt(a) - endAt(b)).pop();
  const event = [...events].sort((a, b) => a.at - b.at).pop();
  if (event && (!day || event.at > endAt(day))) return event.to;
  return day ? balanceOf(day.session) : null;
}

export function recentReloads(events: BankEvent[], now = Date.now()): number {
  return events.filter((e) => e.reason === "reload_after_loss" && now - e.at < 30 * 86_400_000).length;
}

/** O que o mentor diz. Escrito por nós, nunca improvisado pela IA. */
export function mentor(reason: BankReason, reloads: number): string {
  if (reason === "reload_after_loss")
    return [
      t("Mano, vou ser direto porque estou do teu lado: ninguém ganha dinheiro do mercado sem seguir um plano. Recarregar para recuperar o que perdeste é o calor do momento a decidir por ti, e é assim que uma má sequência vira banca quebrada. Tu não és refém do mercado: és quem controla a mão e as emoções."),
      reloads >= 2 ? t("Já é a {reloads}.ª vez em 30 dias que recarregas depois de perder. Isso já é um padrão, e padrões mudam-se com ajuda: considera uma pausa e fala com alguém de confiança ou um profissional.", { reloads }) : "",
      t("Hoje opero contigo em modo cautela: metade do valor e um só loss."),
    ].filter(Boolean).join(" ");
  if (reason === "outside_loss")
    return t("Perdeste a operar sem o plano, e isso diz tudo: sem plano, o resultado é sorte e a sorte acaba. Não é um julgamento, é um ponto de partida. Da próxima vez abre-me antes de operar, não depois. Hoje vamos em modo cautela: metade do valor e um só loss.");
  if (reason === "outside_gain") return t("Ganhaste fora do plano. Cuidado com isto: um ganho sem plano ensina a confiar na sorte, e é a sorte que depois cobra. Daqui para a frente, abre-me antes de operar.");
  if (reason === "deposit") return t("Depósito registado. Dinheiro novo entra no plano e não por cima dele: a entrada continua a ser a que a tua gestão manda.");
  if (reason === "withdrawal") return t("Boa: tirar dinheiro faz parte de operar como profissional. Registado.");
  return t("Corrigido. Passei a usar o valor que me deste.");
}

export type Level = "ok" | "watch" | "danger" | "broke";
export interface Health {
  current: number;
  peak: number;
  drawdownPct: number;
  level: Level;
  message: string;
}

/** Estado da banca. O pico recomeça depois de um levantamento, para não confundir saque com perda. */
export function health(days: D[], events: BankEvent[]): Health | null {
  const current = expectedBank(days, events);
  if (current === null) return null;
  const since = Math.max(0, ...events.filter((e) => e.reason === "withdrawal").map((e) => e.at));
  const values = [
    ...days.filter((d) => d.startedAt >= since).flatMap((d) => [d.session.rules.startingBalance, ...d.session.entries.map((e) => e.balance)]),
    ...events.filter((e) => e.at >= since).map((e) => e.to),
    current,
  ];
  const peak = Math.max(...values);
  const drawdownPct = peak > 0 ? Math.round(((peak - current) / peak) * 1000) / 10 : 0;
  const last = [...days].sort((a, b) => endAt(a) - endAt(b)).pop();
  const broke = current <= 0 || last?.session.ended === "no_funds" || drawdownPct >= 80;
  const level: Level = broke ? "broke" : drawdownPct >= 50 ? "danger" : drawdownPct >= 25 ? "watch" : "ok";
  const message = {
    ok: "",
    watch: t("A tua banca está {drawdownPct}% abaixo do pico. É normal numa má fase, mas é aqui que se tomam as piores decisões. Segue o plano à risca e não tentes recuperar.", { drawdownPct }),
    danger: t("A banca caiu {drawdownPct}% desde o pico. Sugestão de irmão: faz uma pausa de alguns dias, revê o teu setup e a tua gestão e testa em conta demo antes de voltares com dinheiro real.", { drawdownPct }),
    broke: t("A banca está quebrada. Não é o fim: é o sinal de que este operacional não está a funcionar como o estás a usar. Pára com dinheiro real, volta ao básico em conta demo, refaz o plano (outro setup, outra gestão ou outro horário) e só recomeça com um valor pequeno, que possas perder sem mexer na tua vida. E fala com alguém de confiança sobre o peso que isto tem em ti."),
  }[level];
  return { current, peak, drawdownPct, level, message };
}

/** Série da banca por sessão e totais, separando trading de depósitos e saques. */
export function evolution(days: D[], events: BankEvent[]) {
  const sorted = [...days].sort((a, b) => a.startedAt - b.startedAt);
  const points = sorted.length ? [sorted[0].session.rules.startingBalance, ...sorted.map((d) => balanceOf(d.session))] : [];
  const trading = sorted.reduce((sum, d) => sum + (balanceOf(d.session) - d.session.rules.startingBalance), 0);
  const added = events.filter((e) => e.to > e.from && e.reason !== "correction").reduce((s, e) => s + (e.to - e.from), 0);
  const removed = events.filter((e) => e.to < e.from && e.reason !== "correction").reduce((s, e) => s + (e.from - e.to), 0);
  let top = 0;
  let maxDrop = 0;
  for (const v of points) {
    top = Math.max(top, v);
    if (top > 0) maxDrop = Math.max(maxDrop, ((top - v) / top) * 100);
  }
  return { points, trading: Math.round(trading * 100) / 100, added: Math.round(added * 100) / 100, removed: Math.round(removed * 100) / 100, maxDropPct: Math.round(maxDrop * 10) / 10 };
}
