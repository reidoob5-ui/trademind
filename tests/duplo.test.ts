import test from "node:test";
import assert from "node:assert/strict";
import { createSession, record, balanceOf, type Session } from "../shared/management.js";
import { NIGHTS, night, simRules, summarize } from "../shared/night.js";
import { GENERIC, MIN_AFTER_LOSS, adherence, habitsOf, measure, monthDuplo, nightDuplo, noHabits, overAfterLoss, stopPassed, wilson, without } from "../shared/duplo.js";
import type { Profile } from "../shared/types.js";

const binary: Profile = { mode: "binary", strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "AOA", startingBalance: 10_000, riskPct: 2, payoutPct: 80, stopWins: 5, stopLosses: 3, sorosLevels: 2 };
const rules = simRules(binary, 10_000, 80);
const sky = <T>(make: (i: number) => T, n = 300) => Array.from({ length: n }, (_, i) => make(i));

test("duplo: sem hábitos, o Duplo é igual ao plano nas mesmas sortes", () => {
  const plan = sky((i) => night(rules, 50, false, i));
  const duplo = sky((i) => nightDuplo(rules, 50, false, i, noHabits, null));
  assert.deepEqual(duplo.map((e) => e.end), plan.map((e) => e.end));
});

test("duplo: é determinístico e com hábitos nunca acaba melhor em média que o plano", () => {
  const h = { over: 1, ratio: 2, stop: 1, personal: { over: true, stop: true } };
  const a = sky((i) => nightDuplo(rules, 50, false, i, h, null));
  assert.deepEqual(a, sky((i) => nightDuplo(rules, 50, false, i, h, null)));
  const plan = summarize(sky((i) => night(rules, 50, false, i)));
  const duplo = summarize(a);
  assert.ok(duplo.broke >= plan.broke);
  assert.ok(duplo.median <= plan.median);
});

test("duplo: mais hábitos, mais bancas quebradas; tirar um de cada vez mostra qual pesa", () => {
  const h = { over: 1, ratio: 2, stop: 1, personal: { over: true, stop: true } };
  const broke = (x: typeof h) => sky((i) => monthDuplo(rules, 50, i, x, null), 200).filter((e) => e.light === "broke").length;
  const both = broke(h);
  assert.ok(both >= broke(without(h, "over")));
  assert.ok(both >= broke(without(h, "stop")));
});

test("duplo: Wilson dá margem larga com poucos dados", () => {
  const few = wilson(3, 10);
  const many = wilson(300, 1000);
  assert.ok(few.hi - few.lo > many.hi - many.lo);
  assert.deepEqual(wilson(0, 0), { lo: 0, hi: 1 });
});

const day = (outcomes: ("win" | "loss")[], stakes: number[], followedPlan: boolean | null = null): { session: Session; followedPlan: boolean | null } => {
  let s = createSession(rules, false);
  outcomes.forEach((o, i) => (s = record(s, o, stakes[i] ? { stake: stakes[i] } : {})));
  return { session: s, followedPlan };
};

test("duplo: mede subir o valor depois de um loss e passar o stop", () => {
  const d = day(["loss", "loss", "win", "loss"], [0, 400, 0, 0], false);
  const o = overAfterLoss(d.session);
  assert.equal(o.n, 2);
  assert.equal(o.k, 1);
  assert.deepEqual(stopPassed({ ...d, session: { ...d.session, ended: "stop_loss" } }), { reached: true, passed: true });
  const clean = day(["win", "loss"], [], null);
  assert.equal(adherence(clean.session).followed, 2);
});

test("duplo: hábito pessoal só com dados suficientes; antes disso, genérico", () => {
  const few = measure([day(["loss", "loss"], [0, 400])]);
  const h = habitsOf(few);
  assert.equal(h.personal.over, false);
  assert.equal(h.over, GENERIC.over);
  assert.equal(habitsOf(few, { over: 0.1 }).over, 0.1);
  const lots = measure(Array.from({ length: MIN_AFTER_LOSS + 2 }, () => day(["loss", "loss"], [0, 400])));
  assert.equal(habitsOf(lots).personal.over, true);
  assert.equal(habitsOf(lots).over, 1);
  assert.ok(balanceOf(day(["win"], []).session) > 0);
  assert.ok(NIGHTS > 0);
});

test("duplo: mede hábitos apenas no modo de trading selecionado", () => {
  const forex = simRules({ ...binary, mode: "forex" }, 10_000, 80);
  const days = [day(["loss"], []), { session: record(createSession(forex, false), "win"), followedPlan: true }];
  assert.equal(measure(days, "binary").entries.sessions, 1);
  assert.equal(measure(days, "forex").entries.sessions, 1);
});
