import assert from "node:assert/strict";
import { test } from "node:test";
import { dateKey, tradingDay } from "../src/storage";

const local = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);

test("o dia vira à meia-noite", () => {
  assert.equal(dateKey(local(2026, 12, 11, 0, 0)), "2026-12-11");
  assert.equal(dateKey(local(2026, 12, 10, 23, 59)), "2026-12-10");
});

test("uma sessão pertence ao dia em que começou", () => {
  const day = { date: "2026-12-11", startedAt: local(2026, 12, 11, 0, 59).getTime() } as Parameters<typeof tradingDay>[0];
  assert.equal(tradingDay(day), "2026-12-11");
});
