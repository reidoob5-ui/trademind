import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCheckIn } from "../shared/checkin.js";
import { createSession, nextStake, record, breakEvenRate, balanceOf } from "../shared/management.js";
import { frequentAlerts, toCsv, weekly } from "../shared/report.js";
import { merge } from "../src/merge.js";
import { react, readMood, soundsHopeless } from "../shared/mood.js";
import { kellyFraction, masanielloModel, normalize, profileErrors } from "../shared/management.js";
import { due, parseWindow, windowsErrors } from "../shared/schedule.js";
import { findPatterns } from "../shared/patterns.js";
import { match, parseNumber } from "../src/flows/io.js";
import { EMPTY } from "../src/storage.js";
import type { CheckInAnswers, Profile } from "../shared/types.js";

const calm: CheckInAnswers = { sleep: "over6", substance: false, feeling: "calm", problems: [], noSetup: "close", firstLoss: "accept", capital: "spare", target: "none" };
const profile: Profile = { strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "USD", startingBalance: 100, riskPct: 2, payoutPct: 80, stopWins: 5, stopLosses: 1, sorosLevels: 2 };

test("respostas tranquilas: pode operar", () => assert.equal(evaluateCheckIn(calm).verdict, "ready"));
test("sono péssimo bloqueia", () => assert.equal(evaluateCheckIn({ ...calm, sleep: "under4" }).verdict, "not_today"));
test("dinheiro urgente bloqueia", () => assert.equal(evaluateCheckIn({ ...calm, problems: [{ key: "money", presence: 0, ownership: 0, money: "urgent" }] }).blocked, true));
test("problema que não afeta não pesa", () => assert.equal(evaluateCheckIn({ ...calm, problems: [{ key: "work", presence: 0, ownership: 2, money: "none" }] }).verdict, "ready"));
test("calmo mas com pressão escondida", () => {
  const r = evaluateCheckIn({ ...calm, target: "must" });
  assert.equal(r.verdict, "caution");
  assert.match(r.reasons[0], /Disseste que estás calmo/);
});
test("respostas em falta ou inválidas são recusadas", () => {
  assert.throws(() => evaluateCheckIn({ ...calm, problems: undefined as never }));
  assert.throws(() => evaluateCheckIn({ ...calm, target: "toString" as never }));
});
test("5x1: um loss fecha", () => assert.equal(record(createSession(profile, false), "loss").ended, "stop_loss"));
test("5x1: cinco wins fecham", () => {
  let s = createSession(profile, false);
  for (let i = 0; i < 5; i++) s = record(s, "win");
  assert.equal(s.ended, "stop_win");
  assert.equal(balanceOf(s), 108);
  assert.throws(() => record(s, "win"));
});
test("travão corta o valor e o limite", () => {
  const s = createSession({ ...profile, stopLosses: 3 }, true);
  assert.equal(nextStake(s), 1);
  assert.equal(s.rules.stopLosses, 1);
});
test("soros reinveste e volta à base", () => {
  let s = createSession({ ...profile, method: "soros", stopLosses: 2 }, false);
  s = record(s, "win");
  assert.equal(nextStake(s), 3.6);
  s = record(s, "win");
  assert.equal(nextStake(s), 6.48);
  s = record(s, "win");
  assert.equal(nextStake(s), 2);
  s = record(s, "loss");
  assert.equal(nextStake(s), 2);
});
test("percentual nunca sobe depois de loss", () => {
  const s = record(createSession({ ...profile, method: "percent", stopLosses: 3 }, false), "loss");
  assert.equal(nextStake(s), 1.96);
});
test("risco acima do teto é recusado", () => assert.throws(() => createSession({ ...profile, riskPct: 50 }, false)));
test("ponto de equilíbrio", () => assert.equal(breakEvenRate(80), 55.6));

test("pressão por área", () => assert.deepEqual(evaluateCheckIn({ ...calm, sleep: "4to6", target: "must" }).areas, { body: 2, emotion: 0, life: 0, impulse: 0, money: 3 }));
test("alertas mais frequentes e semana", () => {
  const areas = evaluateCheckIn({ ...calm, target: "must" }).areas;
  const checks = [{ at: 1, date: "2026-12-07", feeling: "calm" as const, verdict: "caution" as const, areas }];
  assert.deepEqual(frequentAlerts(checks), [["money", 1]]);
  assert.equal(weekly(checks, [], "2026-12-01").checks, 1);
  assert.equal(weekly(checks, [], "2026-12-08").checks, 0);
});
test("CSV protege contra fórmulas", () => assert.match(toCsv([], [{ date: "2026-12-07", feeling: "calm", session: createSession(profile, false), followedPlan: true, note: '=1+1 "x"' }]), /"'=1\+1 ""x"""/));

test("juntar aparelhos não destranca um stop", () => {
  const stopped = record(createSession(profile, false), "loss");
  const day = (session: typeof stopped, startedAt: number) => ({ date: "2026-12-08", feeling: "calm" as const, session, askMood: false, cooldownUntil: 0, followedPlan: null, note: "", startedAt });
  const phone = { ...EMPTY, days: [day(createSession(profile, false), 5)] };
  const laptop = { ...EMPTY, days: [day(stopped, 4)] };
  assert.equal(merge(phone, laptop).days[0].session.ended, "stop_loss");
  assert.equal(merge({ ...EMPTY, erasedAt: 10 }, laptop).days.length, 0);
});

test("limites novos: meta, perda máxima e máximo de entradas", () => {
  const free = { ...profile, stopWins: 0, stopLosses: 10 };
  assert.equal(record(createSession({ ...free, maxEntries: 1 }, false), "win").ended, "max_entries");
  assert.equal(record(createSession({ ...free, profitTargetPct: 1 }, false), "win").ended, "stop_win");
  const s = record(createSession({ ...free, lossLimitPct: 3 }, false), "loss");
  assert.equal(nextStake(s), 1);
  assert.equal(record(s, "loss").ended, "stop_loss");
});
test("sentimentos e travões", () => {
  assert.equal(readMood("quero recuperar já"), "recover");
  assert.equal(readMood("não estou bem"), "anxious");
  assert.equal(soundsHopeless("não aguento mais"), true);
  const s = record(createSession({ ...profile, stopLosses: 3 }, false), "loss");
  assert.equal(react("recover", "loss", s).close, false);
  s.entries[0].mood = { tag: "recover", note: "" };
  assert.equal(react("recover", "loss", s).close, true);
});
test("radar só fala com 3 casos", () => {
  let s = createSession({ ...profile, stopLosses: 10, stopWins: 0 }, false);
  for (let i = 0; i < 4; i++) { s = record(s, "loss"); s.entries[i].mood = { tag: "angry", note: "" }; }
  assert.match(findPatterns([{ session: s, followedPlan: null }])[0].text, /irritado.*3 de 3/);
});
test("voz para números e opções", () => {
  assert.equal(parseNumber("a minha banca é 1.500 dólares"), 1500);
  assert.equal(parseNumber("dois por cento"), 2);
  assert.equal(match("é price action mesmo", [{ label: "Price action", value: "p" }])?.value, "p");
});

const run = (p: Parameters<typeof createSession>[0], wins: string) => {
  let s = createSession(p, false);
  const seq: string[] = [];
  for (const c of wins) { seq.push(nextStake(s).toFixed(2)); s = record(s, c === "W" ? "win" : "loss"); }
  return seq.join(" ");
};
const base = { ...profile, startingBalance: 1000, riskPct: 1, payoutPct: 100, stopWins: 0, stopLosses: 10, sorosLevels: 3 };
test("Soros níveis 1 a 3 e Delta", () => {
  assert.equal(run({ ...base, method: "soros", sorosLevels: 1 }, "WWL"), "10.00 20.00 10.00");
  assert.equal(run({ ...base, method: "soros", sorosLevels: 3 }, "WWWWW"), "10.00 20.00 40.00 80.00 10.00");
  assert.equal(run({ ...base, method: "soros_delta" }, "WWWWL"), "10.00 10.00 20.00 10.00 10.00");
  assert.equal(run({ ...base, method: "soros_delta" }, "WLW"), "10.00 10.00 10.00");
});
test("Paroli, Oscar e gestão própria nunca sobem depois de loss", () => {
  assert.equal(run({ ...base, method: "paroli" }, "WWLW"), "10.00 20.00 40.00 10.00");
  assert.equal(run({ ...base, method: "oscar" }, "LWLW"), "10.00 10.00 10.00 10.00");
  assert.equal(run({ ...base, method: "oscar", payoutPct: 50 }, "LWWW"), "10.00 10.00 20.00 10.00");
  assert.equal(run({ ...base, method: "custom", customSteps: [2, 3] }, "WWWL"), "10.00 20.00 30.00 10.00");
  assert.deepEqual(profileErrors({ ...base, method: "custom", customSteps: [] }).length > 0, true);
});
test("Kelly e Masaniello", () => {
  const k = { ...base, payoutPct: 80, method: "kelly" as const, kelly: { winRatePct: 60, fraction: 0.5 } };
  assert.ok(Math.abs(kellyFraction(k) - ((0.6 * 1.8 - 1) / 0.8) * 0.5) < 1e-9);
  assert.ok(profileErrors(normalize({ ...k, kelly: { winRatePct: 50, fraction: 0.5 } })).some((e) => /vantagem/.test(e)));
  const m = masanielloModel(5, 2, 80, 10);
  const path = (order: string) => { let x = 1000, n = 5, w = 2; for (const c of order) { const s = x * m.fraction(n, w); x += c === "W" ? s * 0.8 : -s; n--; if (c === "W") w--; if (w === 0) break; } return x; };
  assert.ok(Math.abs(path("WLW") - path("LWW")) < 1e-6 && Math.abs(path("WLW") - 1000 * (1 + m.goalPct / 100)) < 1e-6);
  assert.ok(Math.abs(path("LLLL") - 900) < 1e-6);
  const p = normalize({ ...base, payoutPct: 80, method: "masaniello", maxEntries: 5, masaniello: { wins: 2, maxLossPct: 10 } });
  assert.equal(p.stopLosses, 4);
  assert.deepEqual(profileErrors(p), []);
  const s = record(createSession(p, false), "win");
  assert.ok(nextStake(s) > 0 && nextStake(s) <= 100);
});
test("horários", () => {
  assert.deepEqual(parseWindow("das 14h às 16h30"), { start: "14:00", end: "16:30" });
  assert.equal(parseWindow("16:00 - 15:00"), null);
  assert.equal(windowsErrors([{ start: "09:00", end: "11:00" }, { start: "10:00", end: "12:00" }]).length, 1);
  const w = [{ start: "14:00", end: "16:00" }];
  assert.ok(due(w, new Date(2026, 0, 1, 13, 55), 10, () => false));
  assert.equal(due(w, new Date(2026, 0, 1, 13, 40), 10, () => false), null);
  assert.equal(due(w, new Date(2026, 0, 1, 14, 5), 10, () => true), null);
});

import { evolution, expectedBank, health, mentor } from "../shared/bank.js";
test("banca guardada, saúde e mentor", () => {
  const day = (start: number, outcomes: ("win" | "loss")[], at: number, riskPct = 1) => {
    let s = createSession({ ...base, method: "fixed", startingBalance: start, stopLosses: 10, riskPct }, false);
    s = outcomes.reduce((x, o) => record(x, o), s);
    s.entries.forEach((e) => (e.at = at));
    return { session: s, startedAt: at };
  };
  const d1 = day(1000, ["win", "loss", "loss"], 1000);
  assert.equal(expectedBank([d1], []), 990);
  assert.equal(expectedBank([d1], [{ at: 5000, from: 990, to: 1500, reason: "deposit" }]), 1500);
  assert.equal(health([d1], [])?.level, "ok");
  const bust = day(1000, ["loss", "loss", "loss", "loss", "loss"], 2000, 10);
  assert.equal(health([d1, bust], [])?.level, "danger");
  assert.equal(health([d1], [{ at: 9000, from: 990, to: 100, reason: "outside_loss" }])?.level, "broke");
  assert.match(mentor("reload_after_loss", 2), /plano/);
  const e = evolution([d1], [{ at: 5000, from: 990, to: 1490, reason: "deposit" }]);
  assert.equal(e.added, 500);
  assert.equal(e.trading, -10);
});
