import test from "node:test";
import assert from "node:assert/strict";
import { setupFlow } from "../src/flows/setup.js";
import { summary } from "../shared/setup.js";
import type { Io } from "../src/flows/io.js";

/** Conversa de plano guiada, com as respostas do trader escritas de antemão. */
async function run(answers: { losses: string; mode?: { text: string; value?: string } }) {
  const prompts: string[] = [];
  const notices: string[] = [];
  let extraLimitQuestions = 0;
  const io: Io = {
    say: (text) => notices.push(text),
    ask: async (question) => {
      prompts.push(question);
      if (question.startsWith("O que operas?")) return { text: "Opções binárias", value: "binary" };
      if (question.startsWith("Como é que lês")) return { text: "Price action", value: "price_action" };
      if (question.startsWith("Explica-me")) return { text: "Entro quando a tendência está definida." };
      if (question.startsWith("Em que moeda")) return { text: "AOA", value: "AOA" };
      if (question.startsWith("Com quanto")) return { text: "10000" };
      if (question.startsWith("Quando ganhas")) return { text: "85" };
      if (question.startsWith("Qual gestão")) return { text: "Mão fixa", value: "fixed" };
      if (question.startsWith("Quanto queres arriscar")) return { text: "2%", value: "2" };
      if (question.startsWith("Quantos resultados LOSS")) return { text: answers.losses, value: answers.losses };
      if (question.startsWith("Como contas esses")) return answers.mode ?? { text: "No total da sessão", value: "total" };
      if (question.startsWith("Queres também um limite de wins")) return { text: "Sem limite", value: "0" };
      if (question.includes("Queres acrescentar outro limite?") || question.includes("Queres acrescentar mais algum limite")) {
        extraLimitQuestions++;
        return extraLimitQuestions === 1 ? { text: "Limite financeiro da sessão", value: "loss" } : { text: "Não, chega assim", value: "none" };
      }
      if (question.startsWith("Qual a perda acumulada máxima")) return { text: "5%", value: "5" };
      if (question.startsWith("Em que horário")) return { text: "Já disse todos", value: "done" };
      if (question.startsWith("No máximo quantas sessões")) return { text: "1", value: "1" };
      if (question === "Está certo?") return { text: "Está certo", value: "yes" };
      throw new Error(`Unexpected setup question: ${question}`);
    },
    askMany: async () => [],
  };
  const profile = await setupFlow(io, false);
  return { profile, prompts, notices };
}

test("setup explains the session loss-count limit separately from the money-loss limit", async () => {
  const { profile, prompts, notices } = await run({ losses: "3" });
  assert.equal(profile.stopLosses, 3);
  assert.equal(profile.stopLossMode, "total");
  assert.equal(profile.lossLimitPct, 5);
  assert.equal(prompts.filter((q) => q.startsWith("Quantos resultados LOSS")).length, 1);
  assert.match(prompts.find((q) => q.startsWith("Como contas esses 3 losses")) ?? "", /não precisam de ser seguidos/i);
  assert.match(prompts.find((q) => q.startsWith("Qual a perda acumulada máxima")) ?? "", /banca inicial desta sessão/);
  assert.ok(notices.some((text) => text.includes("mesmo que ainda não tenhas atingido o limite de losses")));
  assert.match(summary(profile), /3 losses no total desta sessão \(não precisam de ser seguidos\)/);
  assert.match(summary(profile), /perda acumulada de 5% da banca inicial desta sessão/);
});

test("setup lets the trader count only consecutive losses", async () => {
  const { profile, prompts } = await run({ losses: "2", mode: { text: "Só seguidos", value: "consecutive" } });
  assert.equal(profile.stopLosses, 2);
  assert.equal(profile.stopLossMode, "consecutive");
  assert.ok(prompts.some((q) => q.startsWith("Como contas esses 2 losses")));
  assert.match(summary(profile), /2 losses seguidos \(um win volta a contar do zero\)/);
});

test("setup understands the spoken answer «seguidos» without a tap", async () => {
  const { profile } = await run({ losses: "2", mode: { text: "seguidos mano" } });
  assert.equal(profile.stopLossMode, "consecutive");
});

test("setup does not ask how to count when the limit is a single loss", async () => {
  const { profile, prompts } = await run({ losses: "1" });
  assert.equal(profile.stopLosses, 1);
  assert.equal(prompts.some((q) => q.startsWith("Como contas esses")), false);
  assert.match(summary(profile), /1 loss/);
});
