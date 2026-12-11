import assert from "node:assert/strict";
import test from "node:test";
import { createSession } from "../shared/management";
import type { Profile } from "../shared/types";
import { dateKey, EMPTY, prune, type Day } from "../src/storage";
import { merge } from "../src/merge";

const profile: Profile = { strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "USD", startingBalance: 100, riskPct: 2, payoutPct: 80, stopWins: 5, stopLosses: 1, sorosLevels: 2 };

test("a retenção anual exige conta e escolha explícita", () => {
  const old: Day = { date: dateKey(new Date(Date.now() - 150 * 86_400_000)), feeling: "calm", session: createSession(profile, false), askMood: false, cooldownUntil: 0, followedPlan: null, startedAt: Date.now() - 150 * 86_400_000, note: "" };
  assert.equal(prune({ ...EMPTY, cloud: true, days: [old] }).days.length, 0);
  assert.equal(prune({ ...EMPTY, cloud: true, historyDays: 365, days: [old] }).days.length, 1);
  assert.equal(prune({ ...EMPTY, cloud: false, historyDays: 365, days: [old] }).days.length, 0);
});

test("preferências mais recentes de retenção, apoio e compromisso sincronizam entre aparelhos", () => {
  const local = { ...EMPTY, historyDays: 365 as const, historyRetentionAt: 20, trustedContact: { name: "Rosa", consentedAt: 10 }, trustedContactAt: 10, dailyCommitment: { date: "2026-12-11", rule: "Setup", at: 20 } };
  const remote = { ...EMPTY, historyDays: 90 as const, historyRetentionAt: 30, trustedContact: null, trustedContactAt: 30, dailyCommitment: { date: "2026-12-11", rule: "Stop", at: 30 } };
  const synced = merge(local, remote);
  assert.equal(synced.historyDays, 90);
  assert.equal(synced.trustedContact, null);
  assert.equal(synced.dailyCommitment?.rule, "Stop");
});

test("a sincronização conserva a data mais antiga de criação do plano", () => {
  const local = { ...EMPTY, planCreatedDate: "2026-12-11" };
  const remote = { ...EMPTY, planCreatedDate: "2026-12-12" };
  assert.equal(merge(local, remote).planCreatedDate, "2026-12-11");
});
