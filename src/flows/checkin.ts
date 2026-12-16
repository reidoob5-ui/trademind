import { FEELINGS, PROBES, PROBLEMS, canReuse, evaluateCheckIn } from "../../shared/checkin";
import { soundsHopeless } from "../../shared/mood";
import { parseSleep } from "../../shared/sleep";
import type { CheckInAnswers, CheckInResult, Feeling, ProblemAnswer, ProblemKey } from "../../shared/types";
import { askAI, aiFailureMessage, type Message } from "../ai";
import { t } from "../i18n";
import { tx } from "../../shared/t";
import { choose, match, tr, type Io, type Option } from "./io";

export interface CheckOutcome {
  result: CheckInResult;
  feeling: Feeling;
  /** Observação livre do companheiro. Não entra no veredicto. */
  note?: string;
  answers: CheckInAnswers;
}

const FEELING_WORDS: Record<Feeling, RegExp> = { calm: /calm|tranquil|bem|normal|fixe/, anxious: /ansios|nervos|preocup|stress/, angry: /irritad|raiva|chatead/, euphoric: /eufor|confiante demais|imparavel/, sad: /baixo|triste|mal/, tired: /cansad|sono|exaust/, hopeless: /sem saida|desesper/ };
const PROBLEM_WORDS: Record<ProblemKey, RegExp> = { money: /dinheiro|divida|conta|renda/, family: /familia|namor|casa|mulher|marido|filho|relac/, health: /saude|doen|hospital/, work: /trabalho|escola|estudo|chefe|emprego/, grief: /perd[ia] alguem|faleceu|morte|luto|noticia/, recent_losses: /loss|perdi|trading|mercado/ };

const opts = <T extends string>(o: Readonly<Record<T, string>>, words: Partial<Record<T, RegExp>> = {}): Option[] =>
  (Object.entries(o) as [T, string][]).map(([value, label]) => ({ value, label: t(label), words: words[value] }));

async function guided(io: Io): Promise<CheckInAnswers> {
  let hopeless = false;
  const watch: Io = {
    say: io.say,
    ask: async (q, o) => {
      const a = await io.ask(q, o);
      hopeless ||= soundsHopeless(a.text);
      return a;
    },
    askMany: async (q, o) => io.askMany(q, o),
  };
  const feeling = await choose<Feeling>(watch, t("Mano, antes do gráfico: como estás agora?"), opts(FEELINGS, FEELING_WORDS));
  const problems: ProblemAnswer[] = [];
  const selectedProblems = await watch.askMany(
    t("O que está a ocupar espaço na tua cabeça hoje? Podes marcar várias opções ou dizer tudo de uma vez."),
    [{ label: t("Nada em particular"), value: "none", words: /nada|nenhum|nao tenho/ }, ...opts(PROBLEMS, PROBLEM_WORDS)],
  );
  for (const key of selectedProblems as ProblemKey[]) {
    const presence = await choose(watch, t("Desde que acordaste, pensaste nisso?"), [{ label: t("Quase não"), value: "0", words: /quase|pouco|nao/ }, { label: t("Vai e volta"), value: "1", words: /volta|as vezes|um pouco/ }, { label: t("Não me sai da cabeça"), value: "2", words: /muito|sempre|sai da cabeca|sim/ }]);
    const ownership = await choose(watch, t("E isso é contigo?"), [{ label: t("É com outros"), value: "0", words: /outro|nao/ }, { label: t("Em parte"), value: "1", words: /parte|meio/ }, { label: t("Sou eu que resolvo"), value: "2", words: /eu|sim|meu/ }]);
    const money = await choose<ProblemAnswer["money"]>(watch, t("Para resolver, é preciso dinheiro?"), [{ label: t("Sim, com urgência"), value: "urgent", words: /urgen|hoje|ja/ }, { label: t("Sim, sem pressa"), value: "later", words: /sem pressa|depois|sim/ }, { label: t("Não"), value: "none", words: /nao/ }]);
    problems.push({ key, presence: Number(presence) as 0 | 1 | 2, ownership: Number(ownership) as 0 | 1 | 2, money });
  }
  const sleep = await askSleep(watch);
  const substance = await choose(watch, t("Bebeste ou usaste alguma coisa que mexe contigo?"), [{ label: t("Não"), value: "no", words: /nao/ }, { label: t("Sim"), value: "yes", words: /sim|bebi/ }]);
  const probe = async <K extends "noSetup" | "firstLoss" | "capital" | "target">(k: K) => choose<CheckInAnswers[K]>(watch, t(PROBES[k].question), opts<string>(PROBES[k].options));
  const noSetup = await probe("noSetup");
  const firstLoss = await probe("firstLoss");
  const capital = await probe("capital");
  const target = await probe("target");
  return { feeling: hopeless ? "hopeless" : feeling, problems, sleep, substance: substance === "yes", noSetup, firstLoss, capital, target };
}

async function withAI(io: Io, got: { note?: string }): Promise<CheckInAnswers> {
  const history: Message[] = [{ role: "user", content: "Quero operar hoje." }];
  let hopeless = false;
  for (let turn = 0; turn < 26; turn++) {
    const r = await askAI("checkin", history);
    history.push({ role: "assistant", content: r.reply });
    if (hopeless) io.say(r.reply);
    if (r.done || hopeless) {
      const { note, ...rest } = (r.data ?? {}) as Record<string, unknown>;
      const answers = { ...(rest as unknown as CheckInAnswers) };
      if (typeof note === "string") got.note = note.slice(0, 300);
      if (hopeless) answers.feeling = "hopeless";
      try {
        evaluateCheckIn(answers);
        return answers;
      } catch {
        if (hopeless) break;
        history.push({ role: "user", content: "(A app avisa: ainda falta informação. Continua a perguntar.)" });
        continue;
      }
    }
    const answer = await io.ask(r.reply, (r.options ?? []).slice(0, 4).map((o) => ({ label: o, value: o })));
    hopeless ||= soundsHopeless(answer.text);
    history.push({ role: "user", content: answer.text });
  }
  if (hopeless) return { feeling: "hopeless", problems: [], sleep: "4to6", substance: false, noSetup: "force", firstLoss: "recover", capital: "needed", target: "must" };
  throw new Error("sem conclusão");
}

/** Aceita toque ou texto/voz livre ("dormi das 20h às 6h", "5 horas e meia"); as horas são calculadas pela app, sem IA. */
async function askSleep(io: Io): Promise<CheckInAnswers["sleep"]> {
  let q = t("Quanto dormiste? Podes tocar ou dizer, por exemplo \"das 23h às 5h\".");
  for (;;) {
    const a = await io.ask(q, tr(SLEEP));
    const found = a.value ?? parseSleep(a.text) ?? match(a.text, tr(SLEEP))?.value;
    if (found !== undefined) return found as CheckInAnswers["sleep"];
    q = t("Não percebi as horas. Diz-me quanto dormiste, ou toca numa opção.");
  }
}
const SLEEP: Option[] = [{ label: tx("Menos de 4h"), value: "under4", words: /menos|\b[0-3]\b|nada/ }, { label: tx("4 a 6h"), value: "4to6", words: /\b[4-6]\b|quatro|cinco|seis/ }, { label: tx("Mais de 6h"), value: "over6", words: /mais|\b([7-9]|1\d)\b|sete|oito/ }];

const resumo = (a: CheckInAnswers) => {
  const probs = a.problems.length ? a.problems.map((p) => t(PROBLEMS[p.key]).toLowerCase()).join(", ") : t("nenhum problema a pesar");
  return t("{problems}; dinheiro de hoje: {capital}; valor a ganhar: {target}.", { problems: probs, capital: t(PROBES.capital.options[a.capital]).toLowerCase(), target: t(PROBES.target.options[a.target]).toLowerCase() });
};

/** Menos de 30 segundos: o que muda todos os dias (estado, sono, substâncias) pergunta-se sempre; o resto confirma-se com um toque. */
async function quick(io: Io, prev: CheckInAnswers): Promise<CheckInAnswers> {
  let hopeless = false;
  const watch: Io = { say: io.say, ask: async (q, o) => { const a = await io.ask(q, o); hopeless ||= soundsHopeless(a.text); return a; }, askMany: (q, o) => io.askMany(q, o) };
  const feeling = await choose<Feeling>(watch, t("Como estás agora?"), opts(FEELINGS, FEELING_WORDS));
  const sleep = await askSleep(watch);
  const substance = await choose(watch, t("Bebeste ou usaste alguma coisa que mexa contigo?"), [{ label: t("Não"), value: "no", words: /nao/ }, { label: t("Sim"), value: "yes", words: /sim|bebi/ }]);
  const same = await choose(watch, t("O resto está igual ao último check-in? {summary}", { summary: resumo(prev) }), [{ label: t("Igual"), value: "yes", words: /igual|sim|mesmo/ }, { label: t("Mudou algo"), value: "no", words: /mud|nao|diferent/ }]);
  if (same === "yes" && !hopeless) return { ...prev, feeling, sleep, substance: substance === "yes" };
  const full = await guided(watch);
  return { ...full, feeling: hopeless ? "hopeless" : full.feeling };
}

export async function checkInFlow(io: Io, ai: boolean, prev?: { answers?: CheckInAnswers; at: number } | null): Promise<CheckOutcome> {
  let answers: CheckInAnswers | null = null;
  const got: { note?: string } = {};
  const reuse = prev && canReuse(prev.answers, prev.at) ? prev.answers : null;
  let fast = false;
  if (reuse) {
    fast = (await choose(io, t("Já me contaste como és nos últimos dias. Queres o check-in rápido (cerca de 30 segundos) ou a conversa completa?"), [{ label: t("Rápido"), value: "fast", words: /rapid|curto|30/ }, { label: t("Conversa completa"), value: "full", words: /complet|conversa|longo/ }])) === "fast";
  }
  if (fast && reuse) answers = await quick(io, reuse);
  else if (ai) {
    try {
      answers = await withAI(io, got);
    } catch (error) {
      io.say(aiFailureMessage(error));
    }
  }
  answers ??= await guided(io);
  return { result: evaluateCheckIn(answers), feeling: answers.feeling, note: got.note, answers };
}
