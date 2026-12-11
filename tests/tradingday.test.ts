import assert from "node:assert/strict";
import { test } from "node:test";
import { createSession } from "../shared/management";
import { dateKey, tradingDay } from "../src/storage";

const local = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);

test("o dia de trading vira às 04:00", () => {
  assert.equal(dateKey(local(2026, 12, 11, 3, 59)), "2026-12-10");
  assert.equal(dateKey(local(2026, 12, 11, 4, 0)), "2026-12-11");
  assert.equal(dateKey(local(2026, 12, 11, 23, 30)), "2026-12-11");
});

test("uma sessão aberta de madrugada pertence ao dia anterior e já não tranca a manhã", () => {
  const started = local(2026, 12, 11, 0, 59).getTime();
  const day = { date: "2026-12-11", startedAt: started } as Parameters<typeof tradingDay>[0];
  assert.equal(tradingDay(day), "2026-12-10");
  assert.notEqual(tradingDay(day), dateKey(local(2026, 12, 11, 10, 33)));
  void createSession;
});
