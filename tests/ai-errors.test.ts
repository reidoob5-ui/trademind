import assert from "node:assert/strict";
import test from "node:test";
import { aiFailureMessage } from "../shared/ai-errors";

test("explains that AI Gateway credits must be topped up", () => {
  assert.match(aiFailureMessage(new Error("gateway:402:insufficient_funds")), /créditos.*esgotados/i);
});

test("explains an exhausted project or team budget", () => {
  assert.match(aiFailureMessage(new Error("gateway:402:budget_exceeded")), /limite de gastos/i);
});

test("explains payment verification without asking for card details in chat", () => {
  assert.match(aiFailureMessage(new Error("gateway:403:customer_verification_required")), /validar um método de pagamento/i);
});

test("keeps rate-limit and auth errors distinct", () => {
  assert.match(aiFailureMessage(new Error("gateway:429:rate_limited")), /limite de utilização/i);
  assert.match(aiFailureMessage(new Error("gateway:401:auth")), /sessão ou a autenticação/i);
});

test("does not expose unknown internal errors", () => {
  assert.equal(aiFailureMessage(new Error("private stack trace")), "A IA ficou indisponível no momento. Continuo contigo, passo a passo.");
});
