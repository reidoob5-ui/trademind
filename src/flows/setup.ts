import { breakEvenRate, profileErrors } from "../../shared/management";
import type { Method, Profile } from "../../shared/types";
import { askAI, type Message } from "../ai";
import { choose, number, parseNumber, type Io, type Option } from "./io";

const DEFAULTS: Profile = { strategy: "price_action", indicators: "", setupRules: [], method: "fixed", currency: "USD", startingBalance: 0, riskPct: 0, payoutPct: 80, stopWins: 0, stopLosses: 0, sorosLevels: 2, maxEntries: 0, profitTargetPct: 0, lossLimitPct: 0 };
const nums = (list: number[], suffix = ""): Option[] => list.map((n) => ({ label: `${n}${suffix}`, value: String(n) }));
const METHODS: Record<Method, string> = { fixed: "mão fixa", percent: "percentual da banca", soros: "soros" };

export function summary(p: Profile): string {
  const stops = [`${p.stopLosses} loss`, p.stopWins ? `${p.stopWins} wins` : "", p.profitTargetPct ? `meta de ${p.profitTargetPct}%` : "", p.lossLimitPct ? `perda máxima de ${p.lossLimitPct}%` : "", p.maxEntries ? `${p.maxEntries} entradas` : ""].filter(Boolean);
  const stake = Math.floor(p.startingBalance * p.riskPct + 1e-6) / 100;
  return `Banca ${p.startingBalance} ${p.currency}, ${METHODS[p.method]}, entrada de ${stake} ${p.currency} (${Math.round(p.riskPct * 100) / 100}%), retorno ${p.payoutPct}%. Paras com: ${stops.join(" ou ")}.`;
}

async function confirm(io: Io, p: Profile): Promise<boolean> {
  io.say(`${summary(p)} Com esse retorno precisas de acertar mais de ${breakEvenRate(p.payoutPct)}% só para não perder.`);
  return (await choose(io, "Está certo?", [{ label: "Está certo", value: "yes", words: /certo|sim|isso|ok|confirmo/ }, { label: "Quero mudar", value: "no", words: /mudar|nao|errad/ }])) === "yes";
}

async function guided(io: Io): Promise<Profile> {
  for (;;) {
    const p: Profile = { ...DEFAULTS };
    p.strategy = await choose(io, "Como é que lês o mercado?", [
      { label: "Price action", value: "price_action", words: /price|acao do preco|velas/ },
      { label: "Volume profile", value: "volume_profile", words: /volume/ },
      { label: "Indicadores", value: "indicators", words: /indicador|rsi|ema|media|macd/ },
    ]);
    if (p.strategy !== "price_action") p.indicators = (await io.ask(p.strategy === "indicators" ? "Quais indicadores usas?" : "O que procuras no volume profile?")).text;
    const rules = (await io.ask("Explica-me como a um irmão: quando é que uma entrada é válida para ti? Podes falar no microfone.")).text;
    p.setupRules = rules.split(/[\n.;]+/).map((r) => r.trim()).filter((r) => r.length > 2);
    if (!p.setupRules.length) p.setupRules = [rules.trim()];
    p.currency = await choose(io, "Em que moeda está a tua banca?", [{ label: "USD", value: "USD", words: /usd|dolar/ }, { label: "AOA", value: "AOA", words: /aoa|kwanza/ }, { label: "EUR", value: "EUR", words: /euro/ }, { label: "BRL", value: "BRL", words: /real|reais/ }]);
    p.startingBalance = await number(io, "Com quanto vais começar?", 1, 1e9);
    let q = "Quanto queres arriscar por entrada? Diz um valor ou uma percentagem.";
    while (!p.riskPct) {
      const a = await io.ask(q, nums([1, 2, 3, 5], "%"));
      const n = a.value !== undefined ? Number(a.value) : parseNumber(a.text);
      const pct = n === null ? 0 : a.value !== undefined || /%|por ?cento/i.test(a.text) ? n : (n / p.startingBalance) * 100;
      if (pct > 0 && pct <= 10) p.riskPct = pct;
      else q = "Para te proteger, a entrada não passa de 10% da banca. Quanto então?";
    }
    p.payoutPct = await number(io, "Quando ganhas, quanto recebes sobre o valor arriscado, em %?", 1, 1000, nums([80, 85, 90, 200], "%"));
    p.method = await choose(io, "E a mão, como geres? Fica igual, acompanha a banca, ou reinvestes o lucro (soros)?", [
      { label: "Mão fixa", value: "fixed", words: /fix|igual|mesm/ },
      { label: "Acompanha a banca", value: "percent", words: /percent|banca|acompanha/ },
      { label: "Soros", value: "soros", words: /soros|reinvest|lucro/ },
    ]);
    if (p.method === "soros") p.sorosLevels = await number(io, "Até quantos níveis de soros?", 1, 3, nums([1, 2, 3]));
    p.stopLosses = await number(io, "Agora o mais importante: com quantos losses paras o dia?", 1, 10, nums([1, 2, 3]));
    p.stopWins = await number(io, "E queres parar depois de quantos wins? Diz 0 se não tens limite.", 0, 50, [{ label: "Sem limite", value: "0", words: /sem|nao/ }, ...nums([2, 3, 5])]);
    for (;;) {
      const extra = await choose(io, "Queres mais algum travão?", [
        { label: "Está bom assim", value: "none", words: /bom|nao|chega|nada/ },
        { label: "Meta de lucro", value: "profit", words: /meta|lucro/ },
        { label: "Perda máxima", value: "loss", words: /perda|perder/ },
        { label: "Máximo de entradas", value: "entries", words: /entrada/ },
      ]);
      if (extra === "none") break;
      if (extra === "profit") p.profitTargetPct = await number(io, "Parar quando ganhares quantos % da banca?", 1, 500);
      if (extra === "loss") p.lossLimitPct = await number(io, "Parar quando perderes quantos % da banca?", 1, 50);
      if (extra === "entries") p.maxEntries = await number(io, "No máximo quantas entradas por dia?", 1, 100);
    }
    const errors = profileErrors(p);
    if (errors.length) io.say(errors[0]);
    else if (await confirm(io, p)) return p;
    io.say("Sem stress, vamos de novo.");
  }
}

async function withAI(io: Io): Promise<Profile> {
  const history: Message[] = [{ role: "user", content: "Quero montar o meu plano." }];
  for (let turn = 0; turn < 30; turn++) {
    const r = await askAI("setup", history);
    history.push({ role: "assistant", content: r.reply });
    if (r.done && r.data) {
      const p = { ...DEFAULTS, ...(r.data as Partial<Profile>) };
      const errors = Array.isArray(p.setupRules) ? profileErrors(p) : ["Falta dizeres quando é que uma entrada é válida."];
      if (!errors.length) {
        io.say(r.reply);
        if (await confirm(io, p)) return p;
        history.push({ role: "user", content: "Quero mudar uma coisa. Pergunta-me o quê." });
      } else history.push({ role: "user", content: `(A app avisa: ${errors[0]} Pergunta-me isso.)` });
      continue;
    }
    const answer = await io.ask(r.reply, (r.options ?? []).slice(0, 4).map((o) => ({ label: o, value: o })));
    history.push({ role: "user", content: answer.text });
  }
  throw new Error("conversa longa demais");
}

export async function setupFlow(io: Io, ai: boolean): Promise<Profile> {
  if (ai) {
    try {
      return await withAI(io);
    } catch {
      io.say("A IA livre não está disponível agora. Continuo eu, passo a passo.");
    }
  }
  return guided(io);
}
