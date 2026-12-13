import { METHODS, breakEvenRate, kellyFraction, masanielloModel, normalize, profileErrors } from "../../shared/management";
import { maxRiskOf } from "../../shared/modes";
import { parseWindow, windowsErrors } from "../../shared/schedule";
import { lossLimitText, summary } from "../../shared/setup";
import type { Method, Profile, StopLossMode, TimeWindow, TradeMode } from "../../shared/types";
import { askAI, aiFailureMessage, type Message } from "../ai";
import { choose, match, number, parseNumber, type Io, type Option } from "./io";

export const AI_DOWN = "A IA ficou indisponível no momento. Continuo eu, passo a passo.";
const DEFAULTS: Profile = { mode: "binary", strategy: "price_action", indicators: "", setupRules: [], method: "fixed", currency: "USD", startingBalance: 0, riskPct: 0, payoutPct: 0, stopWins: 0, stopLosses: 0, sorosLevels: 2, maxEntries: 0, profitTargetPct: 0, lossLimitPct: 0 };
const nums = (list: number[], suffix = ""): Option[] => list.map((n) => ({ label: `${n}${suffix}`, value: String(n) }));
const LOSS_CHASING = /martingale|martingal|dobrar (depois|apos|no) (do )?loss|fibonacci|alembert|labouchere|recuper/;

async function confirm(io: Io, p: Profile): Promise<boolean> {
  io.say(`${summary(p)} Com esse retorno precisas de acertar mais de ${breakEvenRate(p.payoutPct)}% só para não perder.`);
  return (await choose(io, "Está certo?", [{ label: "Está certo", value: "yes", words: /certo|sim|isso|ok|confirmo/ }, { label: "Quero mudar", value: "no", words: /mudar|nao|errad/ }])) === "yes";
}

async function entry(io: Io, p: Profile): Promise<void> {
  p.riskPct = 0;
  let q = "Quanto queres arriscar na entrada inicial? Diz um valor ou uma percentagem.";
  while (!p.riskPct) {
    const a = await io.ask(q, nums([1, 2, 3, 5], "%"));
    const n = a.value !== undefined ? Number(a.value) : parseNumber(a.text);
    const pct = n === null ? 0 : a.value !== undefined || /%|por ?cento/i.test(a.text) ? n : (n / p.startingBalance) * 100;
    if (pct > 0 && pct <= maxRiskOf(p)) p.riskPct = pct;
    else q = `Para te proteger, a entrada não passa de ${maxRiskOf(p)}% da banca. Quanto então?`;
  }
}

const METHOD_OPTIONS: Option[] = [
  { label: "Mão fixa", value: "fixed", words: /fix|igual|mesm/ },
  { label: "% da banca", value: "percent", words: /percent|banca/ },
  { label: "Soros Delta", value: "soros_delta", words: /delta/ },
  { label: "Soros nível 1", value: "soros1", words: /soros.*(1|um|primeiro)\b/ },
  { label: "Soros nível 2", value: "soros2", words: /soros.*(2|dois|segundo)\b|^soros$/ },
  { label: "Soros nível 3", value: "soros3", words: /soros.*(3|tres|terceiro)\b/ },
  { label: "Paroli", value: "paroli", words: /paroli/ },
  { label: "Oscar's Grind", value: "oscar", words: /oscar|grind/ },
  { label: "Masaniello", value: "masaniello", words: /masan|massan|maniello/ },
  { label: "Kelly", value: "kelly", words: /kelly|kely/ },
  { label: "Criar a minha", value: "custom", words: /minha|propri|criar|outra|personaliz/ },
];

/** Escolhe a gestão e os seus parâmetros. Qualquer gestão que aumente depois de um loss é recusada. */
async function management(io: Io, p: Profile): Promise<void> {
  io.say("Agora a gestão. Escolhe uma das conhecidas ou cria a tua. Em todas, o valor nunca sobe depois de um loss: martingale, Fibonacci, D'Alembert e Labouchere ficam de fora porque são o caminho mais curto para queimar a banca.");
  for (;;) {
    let q = "Qual gestão queres usar?";
    let pick = "";
    while (!pick) {
      const a = await io.ask(q, METHOD_OPTIONS);
      const found = a.value ?? match(a.text, METHOD_OPTIONS)?.value;
      if (found) pick = found;
      else if (LOSS_CHASING.test(a.text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""))) {
        io.say("Essa não: aumenta o valor depois de um loss, e é assim que uma má sequência vira banca a zero. Posso fazer uma que só sobe depois de wins, como o Soros, ou crias a tua com os teus números.");
        q = "Qual escolhes?";
      } else q = "Não apanhei. Toca numa das gestões.";
    }
    const levels = /^soros\d$/.test(pick) ? Number(pick.slice(5)) : p.sorosLevels;
    p.method = (/^soros\d$/.test(pick) ? "soros" : pick) as Method;
    p.sorosLevels = p.method === "paroli" ? 3 : levels;
    p.kelly = undefined;
    p.masaniello = undefined;
    p.customSteps = undefined;
    p.maxEntries = 0;
    io.say(METHODS[p.method].about);

    if (p.method === "masaniello") {
      const n = await number(io, "Em quantas entradas queres fazer o ciclo?", 2, 30, nums([5, 7, 10]));
      const w = await number(io, "Quantos wins esperas nessas entradas?", Math.max(1, n - 9), n - 1);
      const loss = await number(io, "Quanto aceitas perder no máximo neste ciclo, em % da banca?", 1, 10, nums([5, 10], "%"));
      p.maxEntries = n;
      p.masaniello = { wins: w, maxLossPct: loss };
      if (masanielloModel(n, w, p.payoutPct, loss).goalPct <= 0) {
        io.say("Com esse retorno, esses wins não dão lucro. Experimenta pedir mais wins ou menos entradas.");
        continue;
      }
    } else if (p.method === "kelly") {
      const rate = await number(io, "Qual é o teu acerto real, em %? Se não tens dados, diz um valor prudente.", 1, 99, nums([55, 60, 65], "%"));
      const frac = await choose<string>(io, "Quanto do Kelly queres usar? O Kelly inteiro oscila demais.", [{ label: "Meio Kelly", value: "0.5", words: /meio|metade|half/ }, { label: "Um quarto", value: "0.25", words: /quarto/ }]);
      p.kelly = { winRatePct: rate, fraction: Number(frac) };
      if (kellyFraction(p) <= 0) {
        io.say(`Com ${p.payoutPct}% de retorno e ${rate}% de acerto não há vantagem matemática: o Kelly manda não operar. Revê o acerto ou escolhe outra gestão.`);
        continue;
      }
    } else {
      await entry(io, p);
      if (p.method === "soros") p.sorosLevels = levels;
      if (p.method === "custom") {
        for (;;) {
          const a = await io.ask("Depois de 1 win, de 2 wins seguidos, e assim por diante, quanto vezes a entrada inicial queres usar? Diz os números, por exemplo «2, 3, 4» (até 6). Um loss volta sempre à inicial.");
          const steps = (a.text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => Number(x.replace(",", ".")));
          if (steps.length >= 1 && steps.length <= 6 && steps.every((x) => x >= 0.1 && x <= 10)) {
            p.customSteps = steps;
            io.say("Uso o teu esquema, mas nunca arrisco mais do que a entrada inicial mais o lucro dessa sequência.");
            break;
          }
          io.say("Preciso de 1 a 6 números entre 0,1 e 10.");
        }
      }
    }
    return;
  }
}

async function schedule(io: Io, p: Profile): Promise<void> {
  io.say("Agora os teus horários. Vou lembrar-te quando chegar a hora e voltar a fazer o check-in antes de cada sessão.");
  const presets: Option[] = [{ label: "Manhã 08:00 às 11:00", value: "08:00 às 11:00" }, { label: "Tarde 14:00 às 17:00", value: "14:00 às 17:00" }, { label: "Noite 19:00 às 22:00", value: "19:00 às 22:00" }, { label: "Já disse todos", value: "done", words: /nao|chega|so isso|ja disse|pronto|nenhum/ }];
  const windows: TimeWindow[] = [];
  let q = "Em que horário costumas operar? Escolhe ou diz, por exemplo, «das 14h às 16h». Podes dar até 4.";
  while (windows.length < 4) {
    const a = await io.ask(q, presets);
    const pick = a.value ?? match(a.text, presets)?.value;
    if (pick === "done") break;
    const w = parseWindow(pick ?? a.text);
    if (w && !windowsErrors([...windows, w]).length) {
      windows.push(w);
      q = "Anotado. Mais algum horário?";
    } else q = "Não percebi a hora ou bate com outro horário. Diz, por exemplo, «das 14h às 16h».";
    if (!windows.length && pick === "done") break;
  }
  p.windows = windows;
  p.sessionsPerDay = await number(io, "No máximo quantas sessões queres fazer por dia?", 1, 6, nums([1, 2, 3]));
  p.remind = windows.length ? (await choose(io, "Queres que o site te lembre quando chegar o horário?", [{ label: "Sim, lembra-me", value: "yes", words: /sim|lembra|quero/ }, { label: "Não preciso", value: "no", words: /nao/ }])) === "yes" : false;
}

async function guided(io: Io): Promise<Profile> {
  for (;;) {
    const p: Profile = { ...DEFAULTS };
    p.mode = await choose<TradeMode>(io, "O que operas? Isto muda os alertas e o limite de risco.", [{ label: "Opções binárias", value: "binary", words: /binari|opco|opcoes/ }, { label: "Forex", value: "forex", words: /forex|fx|moedas|pares/ }]);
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
    p.payoutPct = await number(io, p.mode === "forex" ? "Quando o alvo é atingido, quanto ganhas sobre o que arriscas, em %? (200 = risco:retorno 1:2)" : "Quando ganhas, quanto recebes sobre o valor arriscado, em %?", 1, 1000, p.mode === "forex" ? nums([100, 150, 200, 300], "%") : nums([80, 85, 90, 200], "%"));
    await management(io, p);
    if (p.method !== "masaniello") {
      p.stopLosses = await number(io, "Quantos resultados LOSS fazem o plano parar numa sessão?", 1, 10, nums([1, 2, 3]));
      p.stopLossMode = p.stopLosses === 1 ? "total" : await choose<StopLossMode>(io, `Como contas esses ${p.stopLosses} losses? No total da sessão, mesmo com wins pelo meio (não precisam de ser seguidos), ou só seguidos, em que um win volta a contar do zero?`, [
        { label: "No total da sessão", value: "total", words: /nao segu|total|soma|todos|mesmo/ },
        { label: "Só seguidos", value: "consecutive", words: /segu|consecut|fila|linha/ },
      ]);
      p.stopWins = await number(io, "Queres também um limite de wins nesta sessão? Diz 0 se não quiseres.", 0, 50, [{ label: "Sem limite", value: "0", words: /sem|nao/ }, ...nums([2, 3, 5])]);
    }
    const lossContext = p.method === "masaniello"
      ? `O ciclo Masaniello já tem uma perda máxima de ${p.masaniello?.maxLossPct}% por ciclo.`
      : `O plano para com ${lossLimitText(p.stopLosses, p.stopLossMode)}.`;
    let extraQuestion = `${lossContext} Queres acrescentar outro limite? O limite financeiro é diferente: mede a perda acumulada em % da banca inicial desta sessão.`;
    for (;;) {
      const extra = await choose(io, extraQuestion, [
        { label: "Não, chega assim", value: "none", words: /nao|chega|nada|bom/ },
        { label: "Meta de lucro", value: "profit", words: /meta|lucro/ },
        { label: "Limite financeiro da sessão", value: "loss", words: /perda|perder|financeiro/ },
        ...(p.method === "masaniello" ? [] : [{ label: "Máximo de entradas na sessão", value: "entries", words: /entrada/ }]),
      ]);
      if (extra === "none") break;
      extraQuestion = "Queres acrescentar mais algum limite ou chega assim?";
      if (extra === "profit") p.profitTargetPct = await number(io, "Parar quando ganhares quantos % da banca?", 1, 500);
      if (extra === "loss") {
        io.say("Este travão fecha a sessão quando a perda acumulada chega ao valor escolhido, mesmo que ainda não tenhas atingido o limite de losses. Reinicia na próxima sessão.");
        p.lossLimitPct = await number(io, "Qual a perda acumulada máxima, em % da banca inicial desta sessão?", 1, 50, nums([3, 5, 10], "%"));
      }
      if (extra === "entries") p.maxEntries = await number(io, "No máximo quantas entradas queres nesta sessão?", 1, 100);
    }
    await schedule(io, p);
    const done = normalize(p);
    const errors = profileErrors(done);
    if (errors.length) io.say(errors[0]);
    else if (await confirm(io, done)) return done;
    io.say("Sem stress, vamos de novo.");
  }
}

async function withAI(io: Io): Promise<Profile> {
  const history: Message[] = [{ role: "user", content: "Quero montar o meu plano." }];
  for (let turn = 0; turn < 40; turn++) {
    const r = await askAI("setup", history);
    history.push({ role: "assistant", content: r.reply });
    if (r.done && r.data) {
      const p = normalize({ ...DEFAULTS, ...(r.data as Partial<Profile>) });
      if (p.windows && windowsErrors(p.windows).length) p.windows = [];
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
    } catch (error) {
      io.say(aiFailureMessage(error));
    }
  }
  return guided(io);
}
