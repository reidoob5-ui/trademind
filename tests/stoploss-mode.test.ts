import test from "node:test";
import assert from "node:assert/strict";
import { createSession, lossesCounted, lossesToStop, normalize, profileErrors, record, type Session } from "../shared/management.js";
import { react } from "../shared/mood.js";
import { stopPassed } from "../shared/duplo.js";
import type { Outcome, Profile } from "../shared/types.js";

const base: Profile = { strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "USD", startingBalance: 1000, riskPct: 2, payoutPct: 85, stopWins: 0, stopLosses: 2, sorosLevels: 2 };

/** Regista resultados até a sessão fechar; devolve a sessão e quantas entradas entraram. */
function play(rules: Profile, results: Outcome[], cautious = false): Session {
  let s = createSession(rules, cautious);
  for (const r of results) {
    if (s.ended) break;
    s = record(s, r);
  }
  return s;
}

test("total (por omissão): 2 losses não seguidos fecham ao 2.º, nunca ao 1.º", () => {
  let s = createSession(base, false);
  s = record(s, "loss");
  assert.equal(s.ended, null, "um só loss não pode fechar um limite de 2");
  s = record(s, "win");
  assert.equal(s.ended, null);
  s = record(s, "loss");
  assert.equal(s.ended, "stop_loss");
  assert.equal(s.entries.length, 3);
});

test("seguidos: loss, win, loss não fecha; loss, loss fecha", () => {
  const rules = { ...base, stopLossMode: "consecutive" as const };
  const apart = play(rules, ["loss", "win", "loss"]);
  assert.equal(apart.ended, null);
  assert.equal(lossesCounted(apart), 1);
  const together = play(rules, ["loss", "loss"]);
  assert.equal(together.ended, "stop_loss");
});

test("seguidos: um win volta a contar do zero, mesmo depois de vários losses soltos", () => {
  const s = play({ ...base, stopLosses: 3, stopLossMode: "consecutive" }, ["loss", "loss", "win", "loss", "loss", "win", "loss"]);
  assert.equal(s.ended, null);
  assert.equal(s.entries.length, 7);
  const fecha = play({ ...base, stopLosses: 3, stopLossMode: "consecutive" }, ["loss", "loss", "win", "loss", "loss", "loss", "win"]);
  assert.equal(fecha.ended, "stop_loss");
  assert.equal(fecha.entries.length, 6);
});

test("empate não conta nem interrompe a sequência", () => {
  assert.equal(lossesToStop([{ outcome: "loss" }, { outcome: "draw" }, { outcome: "loss" }], "consecutive"), 2);
  assert.equal(lossesToStop([{ outcome: "loss" }, { outcome: "win" }, { outcome: "draw" }, { outcome: "loss" }], "consecutive"), 1);
  assert.equal(lossesToStop([{ outcome: "loss" }, { outcome: "draw" }, { outcome: "win" }, { outcome: "loss" }], "total"), 2);
});

test("sem modo guardado (planos antigos) conta no total, como sempre", () => {
  assert.equal(base.stopLossMode, undefined);
  assert.equal(lossesToStop([{ outcome: "loss" }, { outcome: "win" }, { outcome: "loss" }]), 2);
});

test("limite de 1 loss fecha logo nos dois modos", () => {
  for (const mode of ["total", "consecutive"] as const) assert.equal(play({ ...base, stopLosses: 1, stopLossMode: mode }, ["loss"]).ended, "stop_loss");
});

test("travão: baixa o limite para 1 e guarda o limite do plano para o explicar", () => {
  const s = createSession({ ...base, stopLosses: 2, stopLossMode: "consecutive" }, true);
  assert.equal(s.rules.stopLosses, 1);
  assert.equal(s.rules.planStopLosses, 2);
  assert.equal(record(s, "loss").ended, "stop_loss");
  assert.equal(createSession({ ...base, stopLosses: 2 }, false).rules.planStopLosses, undefined);
  assert.equal(createSession({ ...base, stopLosses: 1 }, true).rules.planStopLosses, undefined);
});

test("Masaniello conta sempre no total, mesmo que o modo viesse como seguidos", () => {
  const p = normalize({ ...base, method: "masaniello", maxEntries: 10, masaniello: { wins: 6, maxLossPct: 5 }, stopLossMode: "consecutive" });
  assert.equal(p.stopLossMode, "total");
  assert.equal(p.stopLosses, 5);
});

test("modo desconhecido é recusado pela validação", () => {
  assert.deepEqual(profileErrors({ ...base, stopLossMode: "total" }), []);
  assert.deepEqual(profileErrors({ ...base, stopLossMode: "consecutive" }), []);
  assert.ok(profileErrors({ ...base, stopLossMode: "qualquer" as never }).length > 0);
});

test("a mensagem depois de um loss usa os losses que contam", () => {
  const s = play({ ...base, stopLosses: 3, stopLossMode: "consecutive" }, ["loss", "win", "loss"]);
  assert.match(react("calm", "loss", s).reply, /Faltam 2 loss/);
  const t = play({ ...base, stopLosses: 3 }, ["loss", "win", "loss"]);
  assert.match(react("calm", "loss", t).reply, /Faltam 1 loss/);
});

test("passar o stop em prints importados respeita o modo", () => {
  const entries = (list: Outcome[]) => list.map((outcome, i) => ({ stake: 20, outcome, pnl: outcome === "loss" ? -20 : outcome === "win" ? 17 : 0, balance: 1000 - i, source: "screenshot" as const }));
  const day = (rules: Profile, list: Outcome[]) => ({ date: "2026-12-01", imported: true, followedPlan: null as boolean | null, session: { rules, entries: entries(list), ended: "stopped_by_trader" as const } });
  // loss, win, loss, win: com «seguidos» nunca chega ao stop de 2; com «total» chega à 3.ª entrada e continuou.
  const seguidos = stopPassed(day({ ...base, stopLossMode: "consecutive" }, ["loss", "win", "loss", "win"]) as never);
  assert.deepEqual(seguidos, { reached: false, passed: false });
  const total = stopPassed(day({ ...base, stopLossMode: "total" }, ["loss", "win", "loss", "win"]) as never);
  assert.deepEqual(total, { reached: true, passed: true });
});

test("simulação: nenhuma sessão fechada por losses seguidos chega lá sem os ter", () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  for (let n = 0; n < 500; n++) {
    let s = createSession({ ...base, stopLosses: 3, stopLossMode: "consecutive", stopWins: 0 }, false);
    for (let i = 0; i < 60 && !s.ended; i++) s = record(s, rnd() < 0.5 ? "win" : "loss");
    const last3 = s.entries.slice(-3).map((e) => e.outcome);
    if (s.ended === "stop_loss") assert.deepEqual(last3, ["loss", "loss", "loss"]);
    assert.ok(lossesCounted(s) <= 3);
  }
});
