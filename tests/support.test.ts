import assert from "node:assert/strict";
import test from "node:test";
import { supportMessage } from "../shared/support";

test("o pedido de apoio não inclui dados de trading nem detalhes privados", () => {
  assert.equal(supportMessage("Mãe"), "Olá Mãe, parei a sessão de trading como tinha combinado e preciso conversar. Podes falar comigo?");
  assert.match(supportMessage(""), /Parei a sessão de trading/);
});
