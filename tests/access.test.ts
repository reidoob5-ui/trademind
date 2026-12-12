import test from "node:test";
import assert from "node:assert/strict";
import { BASIC_HISTORY_DAYS, accessOf, can } from "../shared/access.js";

const day = 86_400_000;
const now = Date.UTC(2026, 11, 12);
const paid = (plan: string, days: number) => ({ plan, status: "active", current_period_end: new Date(now + days * day).toISOString() });

test("sem pagamentos ligados, tudo está aberto", () => {
  const a = accessOf({ sub: null, createdAt: now - 99 * day, now, enforce: false });
  assert.equal(a.state, "open");
  assert.ok(can(a, "duplo"));
});

test("conta nova: 7 dias de teste com o Básico; depois, nada além de pagar", () => {
  const trial = accessOf({ sub: null, createdAt: now - 3 * day, now, enforce: true });
  assert.equal(trial.state, "trial");
  assert.ok(can(trial, "today"));
  assert.ok(!can(trial, "night"));
  const out = accessOf({ sub: null, createdAt: now - 8 * day, now, enforce: true });
  assert.equal(out.state, "expired");
  assert.ok(!can(out, "today"));
  assert.ok(can(out, "pricing"));
});

test("cada plano abre o que prometeu e a validade manda", () => {
  const pro = accessOf({ sub: paid("professional", 5), createdAt: now - 99 * day, now, enforce: true });
  assert.ok(can(pro, "night") && can(pro, "import") && can(pro, "progress"));
  assert.ok(!can(pro, "talk") && !can(pro, "duplo"));
  assert.ok(can(accessOf({ sub: paid("premium", 5), createdAt: 0, now, enforce: true }), "duplo"));
  assert.equal(accessOf({ sub: paid("premium", -1), createdAt: 0, now, enforce: true }).state, "expired");
  assert.equal(accessOf({ sub: { ...paid("premium", 5), status: "cancelled" }, createdAt: 0, now, enforce: true }).state, "expired");
  assert.equal(accessOf({ sub: paid("free", 5), createdAt: 0, now, enforce: true }).state, "expired");
});

test("o admin tem tudo; o histórico do Básico é de 7 dias", () => {
  assert.ok(can(accessOf({ sub: null, createdAt: 0, now, admin: true, enforce: true }), "talk"));
  assert.equal(BASIC_HISTORY_DAYS, 7);
});
