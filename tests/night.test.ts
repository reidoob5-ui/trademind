import test from "node:test";
import assert from "node:assert/strict";
import { balanceOf, countOf, createSession, METHODS, profileErrors, record, type Session } from "../shared/management.js";
import { BINARY_PAYOUT, entryCap, fromHere, hitRateInterval, luck, luckRate, month, night, NIGHTS, observed, play, simRules, startingRate, stillMatches, summarize, truth } from "../shared/night.js";
import type { Method, Profile } from "../shared/types.js";

const binary: Profile = { mode: "binary", strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "AOA", startingBalance: 10_000, riskPct: 2, payoutPct: 80, stopWins: 5, stopLosses: 3, sorosLevels: 2 };
const forex: Profile = { ...binary, mode: "forex", currency: "USD", payoutPct: 200, riskPct: 1, stopWins: 0 };
const sky = <T>(make: (light: number) => T, size = NIGHTS) => Array.from({ length: size }, (_, i) => make(i));

test("noite 1001: binárias simulam sempre a 85%, forex usa o alvo do trader, ambos com a banca indicada", () => {
  const b = simRules(binary, 55_000, 80);
  assert.equal(b.payoutPct, BINARY_PAYOUT);
  assert.equal(b.startingBalance, 55_000);
  assert.equal(simRules(forex, 700, 300).payoutPct, 300);
});

test("noite 1001: a mesma luz acaba sempre da mesma maneira", () => {
  const rules = simRules(binary, 10_000, 80);
  assert.deepEqual(sky((i) => night(rules, 50, false, i), 50), sky((i) => night(rules, 50, false, i), 50));
});

test("noite 1001: os sorteios respeitam o acerto pedido", () => {
  for (const rate of [33.3, 50, 60]) {
    let wins = 0;
    let total = 0;
    for (let i = 0; i < NIGHTS; i++) {
      const random = luck(i);
      for (let k = 0; k < 10; k++, total++) if (random() * 100 < rate) wins++;
    }
    assert.ok(Math.abs((wins / total) * 100 - rate) < 1.5, `${rate}% deu ${(wins / total) * 100}%`);
  }
});

test("noite 1001: todas as gestões simulam com o plano, sem passar o stop nem o valor combinado", () => {
  const extra: Partial<Record<Method, Partial<Profile>>> = {
    paroli: { sorosLevels: 3 },
    masaniello: { maxEntries: 7, masaniello: { wins: 4, maxLossPct: 5 } },
    kelly: { kelly: { winRatePct: 60, fraction: 0.5 } },
    custom: { customSteps: [2, 3] },
  };
  for (const method of Object.keys(METHODS) as Method[]) {
    const rules = simRules({ ...binary, ...extra[method], method }, 10_000, 80);
    assert.deepEqual(profileErrors(rules), [], method);
    for (let i = 0; i < 200; i++) {
      const s = play(createSession(rules, false), luck(i), 50, entryCap(rules));
      assert.ok(countOf(s, "loss") <= rules.stopLosses, method);
      assert.ok(s.entries.every((e) => e.stake === e.planned), method);
    }
  }
});

test("noite 1001: com travão arrisca metade e para ao primeiro loss", () => {
  const rules = simRules(binary, 10_000, 80);
  const ends = sky((i) => night(rules, 0, true, i).end, 20);
  assert.ok(ends.every((end) => end === 9_900));
});

test("noite 1001: no mês, um stop loss fecha o dia mesmo com várias sessões", () => {
  const rules = simRules({ ...binary, sessionsPerDay: 3 }, 10_000, 80);
  let bank = 10_000;
  for (let day = 0; day < 20; day++) {
    const stake = Math.floor(bank * 2 + 1e-6) / 100;
    bank = Math.round((bank - 3 * stake) * 100) / 100;
  }
  assert.deepEqual(month(rules, 0, 0), { light: "down", end: bank });
});

test("noite 1001: o mês marca banca quebrada quando sobra 20% ou menos", () => {
  const rules = simRules({ ...binary, riskPct: 10 }, 10_000, 80);
  const m = month(rules, 0, 0);
  assert.equal(m.light, "broke");
  assert.ok(m.end <= 2_000);
});

test("noite 1001: aumentar para recuperar quebra muito mais do que seguir o plano", () => {
  const rules = simRules(binary, 10_000, 80);
  const plan = summarize(sky((i) => month(rules, 50, i)));
  const chase = summarize(sky((i) => month(rules, 50, i, true)));
  assert.equal(plan.total, NIGHTS);
  assert.equal(plan.up + plan.down + plan.even + plan.broke, NIGHTS);
  assert.ok(chase.broke > plan.broke + 500, `plano ${plan.broke}, recuperar ${chase.broke}`);
});

test("noite 1001: cada resultado real apaga as luzes que tiveram outra sorte", () => {
  const rules = simRules(binary, 10_000, 80);
  let s = createSession(rules, false);
  const alive = (session: Session) => sky((i) => stillMatches(session, 50, i)).filter(Boolean).length;
  assert.equal(alive(s), NIGHTS);
  s = record(s, "win");
  assert.ok(alive(s) > 440 && alive(s) < 560);
  for (const outcome of ["loss", "win", "loss", "win"] as const) s = record(s, outcome);
  assert.ok(alive(s) < 60);
  assert.equal(alive(record(s, "draw")), alive(s));
});

test("noite 1001: quem vive exatamente a sorte de uma luz acaba onde ela acaba", () => {
  const rules = simRules(binary, 10_000, 80);
  for (let i = 0; i < 40; i++) {
    const random = luck(i);
    let s = createSession(rules, false);
    for (let k = 0; k < 2 && !s.ended; k++) s = record(s, random() * 100 < 50 ? "win" : "loss");
    assert.ok(stillMatches(s, 50, i));
    assert.equal(fromHere(s, 50, i).end, night(rules, 50, false, i).end);
  }
});

test("noite 1001: subir a mão depois de um loss escurece o céu daqui para a frente", () => {
  const start = record(createSession(simRules(binary, 10_000, 80), false), "loss");
  const kept = summarize(sky((i) => fromHere(record(start, "loss"), 50, i)));
  const raised = summarize(sky((i) => fromHere(record(start, "loss", { stake: 1_000 }), 50, i)));
  assert.ok(raised.median < kept.median);
  assert.ok(raised.high < kept.high);
});

test("noite 1001: uma sessão fechada não continua", () => {
  const s = record(createSession(simRules({ ...binary, stopLosses: 1 }, 10_000, 80), false), "loss");
  assert.equal(fromHere(s, 99, 3).end, balanceOf(s));
});

test("noite 1001: o acerto do diário só conta no mesmo modo, ignora empates e precisa de 100 entradas", () => {
  let s = createSession(simRules(binary, 10_000, 80), false);
  for (const outcome of ["win", "draw", "loss"] as const) s = record(s, outcome);
  assert.deepEqual(observed([{ session: s }], "binary"), { wins: 1, total: 2 });
  assert.deepEqual(observed([{ session: s }], "forex"), { wins: 0, total: 0 });
  assert.equal(startingRate({ wins: 70, total: 99 }, "binary", 85), 50);
  assert.equal(startingRate({ wins: 70, total: 100 }, "binary", 85), 70);
  assert.equal(luckRate("forex", 200), 33.3);
});

test("noite 1001: só diz acima ou abaixo do empate quando os dados chegam para isso", () => {
  const breakEven = 54.1;
  assert.equal(truth({ wins: 50, total: 60 }, breakEven), "few");
  assert.equal(truth({ wins: 140, total: 200 }, breakEven), "above");
  assert.equal(truth({ wins: 80, total: 200 }, breakEven), "below");
  assert.equal(truth({ wins: 112, total: 200 }, breakEven), "unclear");
});

test("noite 1001: intervalo do acerto distingue estimativa da incerteza da amostra", () => {
  const interval = hitRateInterval(60, 100);
  assert.ok(interval);
  assert.ok(interval.low < 0.6 && interval.high > 0.6);
  assert.equal(hitRateInterval(0, 0), null);
});
