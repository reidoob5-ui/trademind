import test from "node:test";
import assert from "node:assert/strict";
import { entryAlerts, quickMoods, sessionAlerts, shouldAskMood } from "../shared/alerts.js";
import { canReuse } from "../shared/checkin.js";
import { buildImportedSession, MAX_TRADES, sanitizeTrades } from "../shared/history.js";
import { balanceOf, createSession, nextStake, profileErrors, record } from "../shared/management.js";
import { maxRiskOf } from "../shared/modes.js";
import { findPatterns, processStats, weeklyFocus } from "../shared/patterns.js";
import type { CheckInAnswers, Profile } from "../shared/types.js";

const calm: CheckInAnswers = { sleep: "over6", substance: false, feeling: "calm", problems: [], noSetup: "close", firstLoss: "accept", capital: "spare", target: "none" };
const bin: Profile = { strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "USD", startingBalance: 1000, riskPct: 2, payoutPct: 80, stopWins: 0, stopLosses: 10, sorosLevels: 2 };
const fx: Profile = { ...bin, mode: "forex", riskPct: 1, payoutPct: 200 };

test("modo: binárias é o padrão e o forex tem teto menor", () => {
  assert.equal(maxRiskOf(bin), 10);
  assert.equal(maxRiskOf(fx), 5);
  assert.deepEqual(profileErrors({ ...fx, riskPct: 6 }).length > 0, true);
  assert.deepEqual(profileErrors({ ...bin, riskPct: 6 }), []);
  assert.throws(() => createSession({ ...fx, riskPct: 8 }, false));
  assert.deepEqual(profileErrors({ ...bin, mode: "cripto" as never }).length > 0, true);
});

test("forex: win paga o alvo do plano e o resultado real pode ser indicado", () => {
  let s = createSession(fx, false);
  assert.equal(nextStake(s), 10);
  s = record(s, "win");
  assert.equal(balanceOf(s), 1020);
  s = record(s, "loss", { pnl: 6 });
  assert.equal(s.entries[1].pnl, -6);
  assert.equal(balanceOf(s), 1014);
  s = record(s, "win", { pnl: 37.5 });
  assert.equal(s.entries[2].pnl, 37.5);
});

test("valor real é registado e nunca passa a banca", () => {
  let s = createSession(bin, false);
  s = record(s, "loss", { stake: 50 });
  assert.equal(s.entries[0].stake, 50);
  assert.equal(s.entries[0].planned, 20);
  assert.equal(record(createSession({ ...bin, startingBalance: 10 }, false), "loss", { stake: 999 }).entries[0].stake, 10);
  assert.equal(record(createSession(bin, false), "loss", { stake: -5 }).entries[0].stake, 20);
});

test("alerta: subir o valor depois de um loss é perigo; sem loss é aviso", () => {
  let s = createSession(bin, false);
  s = record(s, "win", { stake: 40 });
  assert.equal(entryAlerts(s, 0)[0].code, "overstake");
  assert.equal(entryAlerts(s, 0)[0].level, "warn");
  s = record(s, "loss");
  s = record(s, "loss", { stake: 60 });
  const last = entryAlerts(s, 2).find((a) => a.code === "overstake_after_loss");
  assert.equal(last?.level, "danger");
  assert.match(last!.text, /martingale/);
});

test("alerta: entrada dentro do valor do plano não alerta", () => {
  const s = record(record(createSession(bin, false), "loss"), "win");
  assert.deepEqual(sessionAlerts(s).filter((a) => a.code.startsWith("overstake")), []);
});

test("alerta: sequência de losses (2 aviso, 3 perigo) e draw não conta", () => {
  let s = createSession(bin, false);
  s = record(s, "loss");
  assert.deepEqual(entryAlerts(s, 0).filter((a) => a.code === "loss_streak"), []);
  s = record(s, "draw");
  s = record(s, "loss");
  assert.equal(entryAlerts(s, 2).find((a) => a.code === "loss_streak")?.level, "warn");
  s = record(s, "loss");
  assert.equal(entryAlerts(s, 3).find((a) => a.code === "loss_streak")?.level, "danger");
});

test("alerta: ritmo acelerado difere por modo", () => {
  const base = Date.now();
  const mk = (p: Profile, n: number, gapMs: number) => {
    let s = createSession({ ...p, stopLosses: 10, maxEntries: 0 }, false);
    for (let i = 0; i < n; i++) {
      s = record(s, i % 2 ? "win" : "loss");
      s.entries[i].at = base + i * gapMs;
    }
    return s;
  };
  assert.ok(entryAlerts(mk(bin, 6, 60_000), 5).some((a) => a.code === "pace"));
  assert.ok(!entryAlerts(mk(bin, 5, 60_000), 4).some((a) => a.code === "pace"));
  assert.ok(entryAlerts(mk(fx, 3, 10 * 60_000), 2).some((a) => a.code === "pace"));
  assert.ok(!entryAlerts(mk(fx, 3, 40 * 60_000), 2).some((a) => a.code === "pace"));
});

test("alerta: fora do horário e excesso de entradas no forex", () => {
  const at = new Date(2026, 0, 5, 22, 30).getTime();
  const rules = { ...bin, windows: [{ start: "14:00", end: "16:00" }] };
  let s = record(createSession(rules, false), "win");
  s.entries[0].at = at;
  assert.ok(entryAlerts(s, 0).some((a) => a.code === "outside_window"));
  s.entries[0].at = new Date(2026, 0, 5, 15, 0).getTime();
  assert.ok(!entryAlerts(s, 0).some((a) => a.code === "outside_window"));
  let f = createSession({ ...fx, stopLosses: 10 }, false);
  for (let i = 0; i < 4; i++) f = record(f, "win");
  assert.ok(entryAlerts(f, 3).some((a) => a.code === "overtrade"));
  assert.ok(!entryAlerts(f, 2).some((a) => a.code === "overtrade"));
});

test("mood: só depois de loss ou de 3 wins seguidos", () => {
  let s = createSession({ ...bin, stopLosses: 10 }, false);
  assert.equal(shouldAskMood(s), false);
  s = record(s, "win");
  assert.equal(shouldAskMood(s), false);
  s = record(record(s, "win"), "win");
  assert.equal(shouldAskMood(s), true);
  assert.equal(shouldAskMood(record(s, "loss")), true);
  assert.equal(shouldAskMood(record(s, "draw")), false);
  assert.equal(quickMoods("loss").includes("recover"), true);
  assert.equal(quickMoods("win").includes("recover"), false);
});

test("check-in rápido: só reaproveita um check-in recente e sem bloqueador", () => {
  const now = Date.now();
  assert.equal(canReuse(calm, now - 86_400_000, now), true);
  assert.equal(canReuse(calm, now - 8 * 86_400_000, now), false);
  assert.equal(canReuse(undefined, now, now), false);
  assert.equal(canReuse(calm, 0, now), false);
  assert.equal(canReuse({ ...calm, sleep: "under4" }, now, now), false);
  assert.equal(canReuse({ ...calm, firstLoss: "recover" }, now, now), false);
  assert.equal(canReuse({ ...calm, feeling: "hopeless" }, now, now), false);
  assert.equal(canReuse({ ...calm, problems: [{ key: "money", presence: 1, ownership: 1, money: "urgent" }] }, now, now), false);
  assert.equal(canReuse({ ...calm, target: "toString" as never }, now, now), false);
});

test("foto do histórico: valida linhas, limita o tamanho e não confia na IA", () => {
  const t = sanitizeTrades([{ pnl: "12,5", stake: 10, time: "9:05" }, { pnl: -10 }, { pnl: "abc" }, null, "x", { pnl: Infinity }, { pnl: 1, stake: -3, time: "25:00" }, { pnl: 1e12 }]);
  assert.deepEqual(t, [{ pnl: 12.5, stake: 10, time: "09:05" }, { pnl: -10 }, { pnl: 1 }]);
  assert.deepEqual(sanitizeTrades("lixo"), []);
  assert.equal(sanitizeTrades(Array.from({ length: 200 }, () => ({ pnl: 1 }))).length, MAX_TRADES);
});

test("foto do histórico: sessão importada fica fechada e com a banca certa", () => {
  const s = buildImportedSession(bin, [{ pnl: 8, stake: 10, time: "14:10" }, { pnl: -10, stake: 10 }, { pnl: 0 }], 100, new Date(2026, 0, 5));
  assert.deepEqual(s.entries.map((e) => [e.outcome, e.balance]), [["win", 108], ["loss", 98], ["draw", 98]]);
  assert.equal(s.ended, "stopped_by_trader");
  assert.equal(s.entries[0].source, "screenshot");
  assert.ok(s.entries[0].at && !s.entries[1].at);
  assert.deepEqual(sessionAlerts(s).filter((a) => a.code.startsWith("overstake")), []);
});

test("padrões e revisão semanal medem processo e só falam com dados", () => {
  assert.deepEqual(weeklyFocus([]), []);
  let s = createSession({ ...bin, stopLosses: 10 }, false);
  for (let i = 0; i < 4; i++) s = record(s, "loss", { stake: 20 + 10 * (i + 1) });
  const days = [{ session: s, followedPlan: false }];
  const stats = processStats(days);
  assert.equal(stats.entries, 4);
  assert.equal(stats.afterLossOverstakes, 3);
  assert.equal(weeklyFocus(days)[0].title, "Não subir depois de um loss");
  assert.ok(weeklyFocus(days).length <= 2);
  assert.ok(findPatterns(days).some((p) => /Aumentaste o valor logo depois de um loss em 3/.test(p.text)));
  assert.equal(findPatterns([{ session: record(createSession(bin, false), "loss", { stake: 50 }), followedPlan: null }]).some((p) => p.kind === "risk"), false);
});

import { imageKind } from "../shared/history.js";
const b64 = (bytes: number[]) => Buffer.from([...bytes, ...new Array(20).fill(0)]).toString("base64");
test("imagem: o tipo declarado tem de bater com os bytes reais", () => {
  const jpg = [0xff, 0xd8, 0xff, 0xe0];
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a];
  const webp = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
  assert.equal(imageKind(`data:image/jpeg;base64,${b64(jpg)}`), "jpeg");
  assert.equal(imageKind(`data:image/png;base64,${b64(png)}`), "png");
  assert.equal(imageKind(`data:image/webp;base64,${b64(webp)}`), "webp");
  assert.equal(imageKind(`data:image/png;base64,${b64(jpg)}`), null);
  assert.equal(imageKind(`data:image/jpeg;base64,${Buffer.from("<script>alert(1)</script>").toString("base64")}`), null);
  assert.equal(imageKind(`data:image/gif;base64,${b64(jpg)}`), null);
  assert.equal(imageKind("data:image/jpeg;base64,@@@"), null);
  assert.equal(imageKind(123), null);
  assert.equal(imageKind(`data:image/jpeg;base64,${b64(jpg)}`, 10), null);
});
