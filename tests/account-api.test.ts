import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import handler from "../api/account.js";

const realFetch = globalThis.fetch;
const calls: { method: string; url: string }[] = [];
let subscription: { provider: string | null; status: string } | null = null;
let authAdminOk = true;
let signedIn = true;

beforeEach(() => {
  calls.length = 0;
  subscription = null;
  authAdminOk = true;
  signedIn = true;
  process.env.VITE_SUPABASE_URL = "https://exemplo.supabase.co";
  process.env.VITE_SUPABASE_ANON_KEY = "anon";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service";
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ method, url });
    if (url.endsWith("/auth/v1/user")) return signedIn ? new Response(JSON.stringify({ id: "u-1", email: "a@b.co", email_confirmed_at: "2026-01-01" })) : new Response("{}", { status: 401 });
    if (url.includes("/rest/v1/subscriptions") && method === "GET") return new Response(JSON.stringify(subscription ? [subscription] : []));
    if (url.includes("/auth/v1/admin/users/")) return new Response("{}", { status: authAdminOk ? 200 : 500 });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; });

function run(body: unknown, method = "POST") {
  const req = { method, headers: { authorization: "Bearer t" }, body } as unknown as VercelRequest;
  const out: { status: number; json: unknown } = { status: 0, json: null };
  const res = { status(n: number) { out.status = n; return this; }, json(b: unknown) { out.json = b; return this; } } as unknown as VercelResponse;
  return handler(req, res).then(() => out);
}

test("só aceita POST", async () => assert.equal((await run({}, "GET")).status, 405));

test("sem sessão válida não apaga nada", async () => {
  signedIn = false;
  const r = await run({ action: "delete", confirm: "APAGAR" });
  assert.equal(r.status, 401);
  assert.equal(calls.some((c) => c.method === "DELETE"), false);
});

test("sem a palavra APAGAR não apaga nada", async () => {
  for (const confirm of [undefined, "apagar", "sim"]) {
    const r = await run({ action: "delete", confirm });
    assert.equal(r.status, 400);
  }
  assert.equal(calls.some((c) => c.method === "DELETE"), false);
});

test("apaga as tabelas da pessoa e depois a conta", async () => {
  const r = await run({ action: "delete", confirm: "APAGAR" });
  assert.equal(r.status, 200);
  const deletes = calls.filter((c) => c.method === "DELETE").map((c) => c.url);
  for (const t of ["user_state", "payments", "subscriptions", "ai_usage", "history_usage"]) assert.ok(deletes.some((u) => u.includes(`/rest/v1/${t}?user_id=eq.u-1`)), t);
  assert.ok(deletes.at(-1)!.endsWith("/auth/v1/admin/users/u-1"), "a conta apaga-se por último");
});

test("subscrição de cartão ativa: recusa, senão o Paddle continuava a cobrar", async () => {
  for (const status of ["active", "trialing", "past_due"]) {
    calls.length = 0;
    subscription = { provider: "paddle", status };
    const r = await run({ action: "delete", confirm: "APAGAR" });
    assert.equal(r.status, 409, status);
    assert.deepEqual(r.json, { error: "cancel_first" });
    assert.equal(calls.some((c) => c.method === "DELETE"), false, "nada se apaga antes de cancelar");
  }
});

test("subscrição de cartão já cancelada ou plano Multicaixa não bloqueiam", async () => {
  for (const sub of [{ provider: "paddle", status: "cancelled" }, { provider: "appypay", status: "active" }, { provider: "nowpayments", status: "active" }]) {
    subscription = sub;
    assert.equal((await run({ action: "delete", confirm: "APAGAR" })).status, 200, JSON.stringify(sub));
  }
});

test("se o Supabase recusar apagar a conta, diz que falhou", async () => {
  authAdminOk = false;
  assert.equal((await run({ action: "delete", confirm: "APAGAR" })).status, 502);
});
