import test from "node:test";
import assert from "node:assert/strict";
import { BASIC_HISTORY_DAYS, accessOf, can, expiringIn } from "../shared/access.js";

const day = 86_400_000;
const now = Date.UTC(2026, 11, 12);
const paid = (plan: string, days: number) => ({ plan, status: "active", current_period_end: new Date(now + days * day).toISOString() });

test("sem pagamentos ligados, tudo está aberto", () => {
  const a = accessOf({ sub: null, createdAt: now - 99 * day, now, enforce: false });
  assert.equal(a.state, "open");
  assert.ok(can(a, "duplo"));
});

test("sem plano pago nada abre além dos planos: não há teste grátis", () => {
  const fresh = accessOf({ sub: null, createdAt: now - 1 * day, now, enforce: true });
  assert.equal(fresh.state, "expired");
  assert.ok(!can(fresh, "today") && !can(fresh, "talk"));
  assert.ok(can(fresh, "pricing"));
});

test("aviso 5 dias antes de acabar e só então", () => {
  const sub = (d: number) => accessOf({ sub: paid("basic", d), createdAt: 0, now, enforce: true });
  assert.equal(expiringIn(sub(6), now), null);
  assert.equal(expiringIn(sub(5), now), 5);
  assert.equal(expiringIn(sub(0.5), now), 1);
  assert.equal(expiringIn(accessOf({ sub: null, createdAt: 0, now, enforce: true }), now), null);
  assert.equal(expiringIn(accessOf({ sub: null, createdAt: 0, now, admin: true, enforce: true }), now), null);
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
