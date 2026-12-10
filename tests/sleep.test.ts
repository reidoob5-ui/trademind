import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSleep, sleepHours } from "../shared/sleep";

test("horas de sono por intervalo, incluindo a passagem da meia-noite", () => {
  assert.equal(sleepHours("dormi das 20h às 6h"), 10);
  assert.equal(sleepHours("das 23:30 às 5:00"), 5.5);
  assert.equal(sleepHours("das 8 da noite às 6 da manhã"), 10);
  assert.equal(sleepHours("das 1h às 6h"), 5);
});

test("horas de sono por duração", () => {
  assert.equal(sleepHours("dormi 5 horas"), 5);
  assert.equal(sleepHours("6h30"), 6.5);
  assert.equal(sleepHours("cinco horas e meia"), 5.5);
  assert.equal(sleepHours("dormi umas sete horas"), 7);
  assert.equal(sleepHours("sem ideia"), null);
});

test("faixas de sono", () => {
  assert.equal(parseSleep("das 20h às 6h"), "over6");
  assert.equal(parseSleep("das 2h às 6h"), "4to6");
  assert.equal(parseSleep("dormi 3 horas"), "under4");
  assert.equal(parseSleep("5 horas"), "4to6");
  assert.equal(parseSleep("6 horas"), "4to6");
  assert.equal(parseSleep("mais de 6 horas"), "over6");
  assert.equal(parseSleep("menos de 4"), "under4");
  assert.equal(parseSleep("não dormi nada"), "under4");
  assert.equal(parseSleep("hmm"), undefined);
});

import { talkContext } from "../shared/talk";
test("contexto da conversa livre não inclui valores da banca", () => {
  const ctx = talkContext(null, [], []);
  assert.equal(ctx, "");
});
