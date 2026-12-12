import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { angolaPhone, paddleVerified, payState, periodEnd, planOfPrice, priceAoa, subscriptionStatus } from "../shared/billing.js";

test("preço em kwanzas: arredonda às 50 kz e recusa taxas inválidas", () => {
  assert.equal(priceAoa(10, 912), 9100);
  assert.equal(priceAoa(10, 0), 0);
  assert.equal(priceAoa(0, 900), 0);
});

test("os dias somam-se quando se paga antes de expirar", () => {
  const now = Date.UTC(2026, 11, 12);
  const day = 86_400_000;
  assert.equal(periodEnd(now, null), now + 30 * day);
  assert.equal(periodEnd(now, now + 5 * day), now + 35 * day);
  assert.equal(periodEnd(now, now - 5 * day), now + 30 * day);
});

test("telefone de Angola para o Multicaixa Express", () => {
  assert.equal(angolaPhone("+244 923 456 789"), "923456789");
  assert.equal(angolaPhone("923456789"), "923456789");
  assert.equal(angolaPhone("0923456789"), null);
  assert.equal(angolaPhone("823456789"), null);
});

test("estados do AppyPay", () => {
  assert.equal(payState("Success"), "paid");
  assert.equal(payState("Failed"), "failed");
  assert.equal(payState("Expired"), "failed");
  assert.equal(payState("Pending"), "pending");
  assert.equal(payState(undefined), "pending");
});

test("webhook do Paddle: só aceita assinatura válida, recente e sobre o corpo exato", () => {
  const secret = "pdl_ntfset_teste";
  const body = '{"event_id":"evt_1"}';
  const now = 1_800_000_000_000;
  const ts = String(now / 1000);
  const h1 = createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");
  assert.ok(paddleVerified(body, `ts=${ts};h1=${h1}`, secret, now));
  assert.ok(!paddleVerified(body + " ", `ts=${ts};h1=${h1}`, secret, now));
  assert.ok(!paddleVerified(body, `ts=${ts};h1=${h1}`, "outro", now));
  assert.ok(!paddleVerified(body, `ts=${ts};h1=${h1}`, secret, now + 10 * 60_000));
  assert.ok(!paddleVerified(body, undefined, secret, now));
  assert.ok(!paddleVerified(body, `ts=${ts};h1=zz`, secret, now));
});

test("preço do Paddle para plano, e estado", () => {
  const env = { PADDLE_PRICE_BASIC: "pri_a", PADDLE_PRICE_PREMIUM: "pri_c" };
  assert.equal(planOfPrice("pri_c", env), "premium");
  assert.equal(planOfPrice("pri_x", env), null);
  assert.equal(planOfPrice("pri_b", env), null);
  assert.equal(subscriptionStatus("canceled"), "cancelled");
  assert.equal(subscriptionStatus("qualquer"), "inactive");
});
