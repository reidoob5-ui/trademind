import assert from "node:assert/strict";
import test from "node:test";
import { match, matchMany, parseNumber } from "../src/flows/io";

const options = [
  { label: "Dinheiro", value: "money", words: /dinheiro|divida|conta|renda/ },
  { label: "Família", value: "family", words: /familia|namor|casa|filho/ },
  { label: "Saúde", value: "health", words: /saude|doenca|hospital/ },
  { label: "Nada em particular", value: "none", words: /nada|nenhum|nao tenho/ },
];

test("match resolves a spoken single option", () => {
  assert.equal(match("Estou preocupado com a família", options)?.value, "family");
});

test("matchMany recognises multiple options in one spoken answer", () => {
  assert.deepEqual(matchMany("Hoje estou preocupado com dinheiro e família", options).map((o) => o.value), ["money", "family"]);
});

test("matchMany supports an explicit no-context answer", () => {
  assert.deepEqual(matchMany("Nada em particular", options).map((o) => o.value), ["none"]);
});

test("number parsing remains available for voice replies", () => {
  assert.equal(parseNumber("duas"), 2);
  assert.equal(parseNumber("1.500,50"), 1500.5);
});

test("an explicit no-context answer stays exclusive when other words overlap", () => {
  assert.deepEqual(matchMany("Nada em particular, também estou em casa", options).map((o) => o.value), ["none"]);
});
