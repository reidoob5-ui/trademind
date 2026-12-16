import { maxRiskOf } from "./modes.js";
import { t, tx } from "./t.js";
import type { EndReason, Method, MoodTag, Outcome, Profile, StopLossMode } from "./types.js";

export const MAX_RISK_PCT = 10;

export interface Entry {
  /** Valor realmente usado. Pode diferir do plano se o trader o disser. */
  stake: number;
  /** Valor que o plano mandava para esta entrada. */
  planned?: number;
  /** Como a entrada chegou à app. Em falta = registada na sessão. */
  source?: "manual" | "screenshot" | "csv";
  outcome: Outcome;
  /** Resultado em dinheiro (negativo no loss). */
  pnl: number;
  balance: number;
  at?: number;
  mood?: { tag: MoodTag; note: string };
}

export interface Session {
  /** Cópia das regras no início: não se mudam a meio. */
  rules: Profile;
  entries: Entry[];
  ended: EndReason | null;
}

const round = (n: number) => Math.round(n * 100) / 100;
const floor = (n: number) => Math.floor(n * 100 + 1e-6) / 100;

export const METHODS: Record<Method, { label: string; about: string }> = {
  fixed: { label: tx("Mão fixa"), about: tx("Entras sempre com o mesmo valor.") },
  percent: { label: tx("% da banca"), about: tx("Entras com a mesma percentagem da banca atual: sobe quando ganhas e desce quando perdes.") },
  soros: { label: tx("Soros"), about: tx("Depois de um win, entras com o valor mais o lucro, até 1, 2 ou 3 níveis. Um loss volta à entrada inicial.") },
  soros_delta: { label: tx("Soros Delta"), about: tx("1.ª mão inicial, 2.ª só com o lucro da 1.ª, 3.ª com a soma dos dois lucros, 4.ª volta à inicial. Um loss volta à inicial.") },
  paroli: { label: tx("Paroli"), about: tx("Dobras a entrada depois de cada win, até 3 vezes. Um loss volta à entrada inicial.") },
  oscar: { label: tx("Oscar's Grind"), about: tx("Sobes uma unidade depois de cada win, nunca depois de um loss, e fechas o ciclo quando ganhas uma unidade.") },
  masaniello: { label: tx("Masaniello"), about: tx("Escolhes quantos wins queres em N entradas e a fórmula calcula o valor de cada entrada para chegares à meta, com perda máxima limitada.") },
  kelly: { label: tx("Kelly"), about: tx("Entras com a fração da banca que a matemática de Kelly manda para o teu acerto e o teu retorno. Se não há vantagem, manda não operar.") },
  custom: { label: tx("A minha gestão"), about: tx("Defines tu os múltiplos depois de cada win seguido. Um loss volta sempre à entrada inicial.") },
};

const q = (p: Pick<Profile, "payoutPct">) => p.payoutPct / 100;

/** Fração da banca que o Kelly manda (já com a fração escolhida). 0 se não há vantagem. */
export function kellyFraction(p: Profile): number {
  if (!p.kelly) return 0;
  const w = p.kelly.winRatePct / 100;
  const b = q(p);
  return Math.max(0, (w * (1 + b) - 1) / b) * p.kelly.fraction;
}

/**
 * Masaniello: com n entradas por jogar e w wins ainda por conseguir, devolve a fração da banca a arriscar.
 * Se acertares exatamente os wins pedidos, acabas na meta pelo caminho que for; se falhares, perdes só o limite do ciclo.
 */
export function masanielloModel(total: number, wins: number, payoutPct: number, maxLossPct: number) {
  // A tabela só depende destes quatro valores. Guardá-la evita refazê-la a cada entrada simulada.
  const key = `${total}|${wins}|${payoutPct}|${maxLossPct}`;
  let model = masanielloCache.get(key);
  if (!model) {
    if (masanielloCache.size >= 50) masanielloCache.clear();
    masanielloCache.set(key, (model = buildMasaniello(total, wins, payoutPct, maxLossPct)));
  }
  return model;
}

const masanielloCache = new Map<string, ReturnType<typeof buildMasaniello>>();

function buildMasaniello(total: number, wins: number, payoutPct: number, maxLossPct: number) {
  const r = payoutPct / 100;
  const ell = maxLossPct / 100;
  const table: [number, number][][] = [];
  const raw = (n: number, w: number): [number, number] => (w <= 0 ? [1, 0] : w > n ? [0, 1] : table[n][w]);
  for (let n = 0; n <= total; n++) {
    table[n] = [];
    for (let w = 1; w <= Math.min(n, wins); w++) {
      const x = raw(n - 1, w);
      const y = raw(n - 1, w - 1);
      table[n][w] = [x[0] + (y[0] - x[0]) / (1 + r), x[1] + (y[1] - x[1]) / (1 + r)];
    }
  }
  const [al, be] = raw(total, wins);
  const fail = ((1 - ell) * al) / (1 - (1 - ell) * be);
  const a = (n: number, w: number) => {
    const [x, y] = raw(n, w);
    return x + fail * y;
  };
  return { goalPct: (1 / a(total, wins) - 1) * 100, fraction: (n: number, w: number) => (a(n - 1, w - 1) - a(n - 1, w)) / ((1 + r) * a(n, w)) };
}

/** Preenche o que a gestão escolhida decide sozinha (paragens do Masaniello, % de entrada de Kelly e Masaniello). */
export function normalize(p: Profile): Profile {
  const out = { ...p };
  if (out.method === "masaniello" && out.masaniello && out.maxEntries) {
    out.stopWins = out.masaniello.wins;
    out.stopLosses = out.maxEntries - out.masaniello.wins + 1;
    out.stopLossMode = "total";
  }
  const first = firstStakePct(out);
  if (out.method === "kelly" || out.method === "masaniello") out.riskPct = Math.round(first * 100) / 100;
  return out;
}

export function firstStakePct(p: Profile): number {
  if (p.method === "kelly") return Math.min(maxRiskOf(p), kellyFraction(p) * 100);
  if (p.method === "masaniello" && p.masaniello && p.maxEntries) {
    const m = masanielloModel(p.maxEntries, p.masaniello.wins, p.payoutPct, p.masaniello.maxLossPct);
    return Math.min(maxRiskOf(p), m.fraction(p.maxEntries, p.masaniello.wins) * 100);
  }
  return p.riskPct;
}

export function profileErrors(p: Profile): string[] {
  const errors: string[] = [];
  if (!(p.method in METHODS)) errors.push(t("Gestão desconhecida."));
  if (p.method === "kelly") {
    const k = p.kelly;
    if (!k || !(k.winRatePct >= 1 && k.winRatePct <= 99) || !(k.fraction > 0 && k.fraction <= 0.5)) errors.push(t("Kelly: indica a tua taxa de acerto (1 a 99%) e usa meio Kelly ou menos."));
    else if (kellyFraction(p) <= 0) errors.push(t("Com esse retorno e esse acerto não há vantagem matemática: o Kelly mandaria não operar. Revê o retorno ou o teu acerto real."));
  }
  if (p.method === "masaniello") {
    const n = p.maxEntries ?? 0;
    const m = p.masaniello;
    if (!m || !Number.isInteger(n) || n < 2 || n > 30 || !Number.isInteger(m.wins) || m.wins < 1 || m.wins >= n) errors.push(t("Masaniello: escolhe o total de entradas (2 a 30) e quantos wins queres, menos que o total."));
    else if (n - m.wins + 1 > 10) errors.push(t("Masaniello: assim aceitavas mais de 10 losses. Diminui o total ou aumenta os wins."));
    else if (!(m.maxLossPct >= 1 && m.maxLossPct <= 10)) errors.push(t("Masaniello: a perda máxima do ciclo vai de 1 a 10% da banca."));
    else if (masanielloModel(n, m.wins, p.payoutPct, m.maxLossPct).goalPct <= 0) errors.push(t("Com esse retorno, acertar esses wins não dá lucro. Pede mais wins ou menos entradas."));
  }
  if (p.method === "custom" && !(Array.isArray(p.customSteps) && p.customSteps.length >= 1 && p.customSteps.length <= 6 && p.customSteps.every((x) => x >= 0.1 && x <= 10))) errors.push(t("A tua gestão: de 1 a 6 passos, cada um entre 0,1 e 10 vezes a entrada inicial."));
  if (!(p.startingBalance > 0)) errors.push(t("Indica o valor inicial."));
  if (p.mode !== undefined && p.mode !== "binary" && p.mode !== "forex") errors.push(t("Modo desconhecido."));
  if (!(p.riskPct > 0 && p.riskPct <= maxRiskOf(p))) errors.push(p.mode === "forex" ? t("O risco por operação tem de estar entre 0 e {max}% da banca.", { max: maxRiskOf(p) }) : t("A entrada tem de estar entre 0 e {max}% da banca.", { max: maxRiskOf(p) }));
  if (!(p.payoutPct > 0 && p.payoutPct <= 1000)) errors.push(t("O retorno por win tem de estar entre 1 e 1000%."));
  if (!(Number.isInteger(p.stopWins) && p.stopWins >= 0 && p.stopWins <= 50)) errors.push(t("Stop win: de 0 (sem limite) a 50."));
  if (!(Number.isInteger(p.stopLosses) && p.stopLosses >= 1 && p.stopLosses <= 10)) errors.push(t("Tens de parar nalgum número de losses, de 1 a 10."));
  if (p.stopLossMode !== undefined && p.stopLossMode !== "total" && p.stopLossMode !== "consecutive") errors.push(t("Escolhe se os losses contam no total da sessão ou só seguidos."));
  if (!(Number.isInteger(p.maxEntries ?? 0) && (p.maxEntries ?? 0) >= 0)) errors.push(t("Máximo de entradas inválido."));
  if (!((p.profitTargetPct ?? 0) >= 0)) errors.push(t("Meta de lucro inválida."));
  if (!((p.lossLimitPct ?? 0) >= 0 && (p.lossLimitPct ?? 0) <= 50)) errors.push(t("A perda máxima acumulada da sessão tem de ser até 50% da banca inicial."));
  if ((p.method === "soros" || p.method === "paroli") && !(Number.isInteger(p.sorosLevels) && p.sorosLevels >= 1 && p.sorosLevels <= 3)) errors.push(t("Soros e Paroli: de 1 a 3 níveis."));
  if (p.sessionsPerDay !== undefined && !(Number.isInteger(p.sessionsPerDay) && p.sessionsPerDay >= 1 && p.sessionsPerDay <= 6)) errors.push(t("Sessões por dia: de 1 a 6."));
  if (!p.setupRules.some((r) => r.trim())) errors.push(t("Falta dizeres quando é que uma entrada é válida."));
  return errors;
}

/** Com veredicto "travão": metade do valor e só um loss. O limite que o trader definiu fica em `planStopLosses` para a app o poder explicar. */
export function createSession(profile: Profile, cautious: boolean): Session {
  const errors = profileErrors(profile);
  if (errors.length) throw new Error(errors[0]);
  const rules: Profile = cautious
    ? { ...profile, riskPct: profile.riskPct / 2, scale: 0.5, stopLosses: 1, ...(profile.stopLosses > 1 ? { planStopLosses: profile.stopLosses } : {}) }
    : { ...profile };
  return { rules, entries: [], ended: null };
}

export function balanceOf(s: Session): number {
  return s.entries.length ? s.entries[s.entries.length - 1].balance : s.rules.startingBalance;
}

export function countOf(s: Session, outcome: Outcome): number {
  return s.entries.filter((e) => e.outcome === outcome).length;
}

/**
 * Losses que contam para o limite. "total" (por omissão): todos os losses da sessão, mesmo não seguidos.
 * "consecutive": só os losses seguidos no fim; um win volta a zero. Um empate nunca conta nem interrompe a sequência.
 */
export function lossesToStop(entries: readonly { outcome: Outcome }[], mode: StopLossMode = "total"): number {
  let n = 0;
  for (let i = entries.length - 1; i >= 0; i--) {
    const o = entries[i].outcome;
    if (o === "loss") n++;
    else if (o === "win" && mode === "consecutive") break;
  }
  return n;
}

/** Losses desta sessão que contam para o limite, segundo o modo escolhido no plano. */
export const lossesCounted = (s: Session): number => lossesToStop(s.entries, s.rules.stopLossMode);

/** Valor da próxima entrada. Nunca aumenta por causa de um loss (sem martingale) nem passa o que ainda se pode perder hoje. */
export function nextStake(s: Session): number {
  const stake = plannedStake(s);
  const limit = s.rules.lossLimitPct ?? 0;
  if (!limit) return stake;
  const left = floor((s.rules.startingBalance * limit) / 100 - (s.rules.startingBalance - balanceOf(s)));
  return Math.max(0, Math.min(stake, left));
}

function plannedStake(s: Session): number {
  const { rules } = s;
  const balance = balanceOf(s);
  const cap = floor((balance * maxRiskOf(rules)) / 100);
  const scale = rules.scale ?? 1;
  const base = floor((rules.startingBalance * rules.riskPct) / 100);
  const r = rules.payoutPct / 100;

  if (rules.method === "kelly") return Math.min(floor(balance * kellyFraction(rules) * scale), cap);
  if (rules.method === "masaniello" && rules.masaniello && rules.maxEntries) {
    const played = s.entries.filter((e) => e.outcome !== "draw");
    const left = rules.maxEntries - played.length;
    const need = rules.masaniello.wins - played.filter((e) => e.outcome === "win").length;
    if (need < 1 || left < need) return 0;
    const m = masanielloModel(rules.maxEntries, rules.masaniello.wins, rules.payoutPct, rules.masaniello.maxLossPct);
    return Math.min(floor(balance * m.fraction(left, need) * scale), cap);
  }
  if (rules.method === "percent") return Math.min(floor((balance * rules.riskPct) / 100), balance);
  if (rules.method === "fixed") return Math.min(base, balance);

  // Progressões: só sobem depois de wins e o loss volta sempre à entrada inicial (nunca martingale).
  let level = 0;
  let stake = base;
  let streakProfit = 0;
  let cycle = 0;
  const profits: number[] = [];
  const reset = () => {
    level = 0;
    stake = base;
    streakProfit = 0;
    profits.length = 0;
  };
  for (const e of s.entries) {
    if (e.outcome === "draw") continue;
    if (rules.method === "oscar") {
      cycle = round(cycle + e.pnl);
      if (e.outcome === "win") {
        if (cycle >= base - 1e-9) {
          cycle = 0;
          stake = base;
        } else stake = Math.max(0.01, Math.min(round(stake + base), floor((base - cycle) / r)));
      }
      continue;
    }
    if (e.outcome !== "win") {
      reset();
      continue;
    }
    if (rules.method === "soros" || rules.method === "paroli") {
      if (level < rules.sorosLevels) {
        level++;
        stake = rules.method === "soros" ? round(e.stake + e.pnl) : round(e.stake * 2);
      } else reset();
    } else if (rules.method === "soros_delta") {
      profits.push(e.pnl);
      level++;
      if (level >= 3) reset();
      else stake = round(profits.reduce((a, b) => a + b, 0));
    } else if (rules.method === "custom") {
      const steps = rules.customSteps ?? [];
      streakProfit += e.pnl;
      level++;
      if (level > steps.length) reset();
      else stake = Math.min(round(base * steps[level - 1]), floor(base + streakProfit));
    }
  }
  return Math.min(stake, balance);
}

/** O que o trader diz que aconteceu de facto, quando difere do plano. */
export interface Actual {
  stake?: number;
  /** Valor absoluto do resultado; o sinal vem do win/loss. Útil no forex, onde o alvo varia. */
  pnl?: number;
}

export function record(s: Session, outcome: Outcome, actual: Actual = {}): Session {
  if (s.ended) throw new Error(t("A sessão já está fechada."));
  const planned = nextStake(s);
  const stake = actual.stake !== undefined && actual.stake > 0 ? Math.min(round(actual.stake), balanceOf(s)) : planned;
  const typed = actual.pnl !== undefined && Number.isFinite(actual.pnl) && actual.pnl >= 0 ? round(actual.pnl) : null;
  const pnl = outcome === "draw" ? 0 : typed !== null ? (outcome === "win" ? typed : -typed) : outcome === "win" ? round((stake * s.rules.payoutPct) / 100) : -stake;
  const balance = round(balanceOf(s) + pnl);
  const next: Session = { ...s, entries: [...s.entries, { stake, planned, outcome, pnl, balance, at: Date.now() }] };
  const { maxEntries = 0, profitTargetPct = 0, lossLimitPct = 0, startingBalance } = s.rules;
  const change = ((balance - startingBalance) / startingBalance) * 100;
  if (lossesCounted(next) >= s.rules.stopLosses || (lossLimitPct && change <= -lossLimitPct + 1e-9)) next.ended = "stop_loss";
  else if ((s.rules.stopWins && countOf(next, "win") >= s.rules.stopWins) || (profitTargetPct && change >= profitTargetPct - 1e-9)) next.ended = "stop_win";
  else if (maxEntries && next.entries.length >= maxEntries) next.ended = "max_entries";
  else if (nextStake(next) <= 0) next.ended = "no_funds";
  return next;
}

/** Taxa de acerto necessária só para não perder dinheiro. */
export function breakEvenRate(payoutPct: number): number {
  return Math.round((100 / (100 + payoutPct)) * 1000) / 10;
}
