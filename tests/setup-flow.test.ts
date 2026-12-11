import test from "node:test";
import assert from "node:assert/strict";
import { setupFlow, summary } from "../src/flows/setup.js";
import type { Io } from "../src/flows/io.js";

test("setup explains the session loss-count limit separately from the money-loss limit", async () => {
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
      if (question.startsWith("Quantos resultados LOSS")) return { text: "3", value: "3" };
      if (question.startsWith("Queres também um limite de wins")) return { text: "Sem limite", value: "0" };
      if (question.includes("Queres acrescentar outro limite?")) {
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
  assert.equal(profile.stopLosses, 3);
  assert.equal(profile.lossLimitPct, 5);
  assert.equal(prompts.filter((q) => q.startsWith("Quantos resultados LOSS")).length, 1);
  assert.match(prompts.find((q) => q.startsWith("Quantos resultados LOSS")) ?? "", /não precisam de ser seguidos/);
  assert.match(prompts.find((q) => q.startsWith("Qual a perda acumulada máxima")) ?? "", /banca inicial desta sessão/);
  assert.ok(notices.some((text) => text.includes("mesmo que ainda não tenhas atingido o limite de losses")));
  assert.match(summary(profile), /3 losses no total desta sessão \(não precisam de ser seguidos\)/);
  assert.match(summary(profile), /perda acumulada de 5% da banca inicial desta sessão/);
});
