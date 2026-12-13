import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { JURISDICTION, LEGAL_VERSION, MIN_AGE, PROVIDERS, legalText, privacyDoc, termsDoc } from "../shared/legal.js";

const contact = { name: "Empresa Exemplo", email: "ajuda@exemplo.ao" };
const privacy = legalText(privacyDoc(contact));
const terms = legalText(termsDoc(contact));

/** Domínios externos que o código contacta, e o fornecedor a que correspondem. Um domínio novo tem de entrar aqui e na política. */
const HOSTS: Record<string, (typeof PROVIDERS)[number] | "ignorar"> = {
  "fonts.googleapis.com": "Google Fonts",
  "cdn.paddle.com": "Paddle",
  "auth.appypay.co.ao": "AppyPay",
  "api.nowpayments.io": "NOWPayments",
  "api-sandbox.nowpayments.io": "NOWPayments",
  "api.groq.com": "Groq",
  "ai-gateway.vercel.sh": "Vercel",
  "api.resend.com": "Resend",
  "www.w3.org": "ignorar",
  "trademind-gold.vercel.app": "ignorar",
  "buy.paddle.com": "Paddle",
  "sandbox-buy.paddle.com": "Paddle",
};

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (name === "node_modules" || name === "dist") return [];
    return statSync(p).isDirectory() ? sources(p) : /\.(ts|tsx|css|html)$/.test(name) ? [p] : [];
  });
}

test("todo o fornecedor externo que o código contacta está declarado na política", () => {
  const found = new Set<string>();
  for (const dir of ["api", "src", "shared"]) for (const f of sources(dir)) for (const m of readFileSync(f, "utf8").matchAll(/https?:\/\/([a-zA-Z0-9.-]+\.[a-z]{2,})/g)) found.add(m[1]);
  for (const f of ["index.html", "vercel.json"]) for (const m of readFileSync(f, "utf8").matchAll(/https?:\/\/([a-zA-Z0-9.-]+\.[a-z]{2,})/g)) found.add(m[1]);
  const unknown = [...found].filter((h) => !(h in HOSTS));
  assert.deepEqual(unknown, [], `Domínio novo no código: decide se é um fornecedor e acrescenta-o a PROVIDERS e à política (shared/legal.ts): ${unknown.join(", ")}`);
  for (const host of found) {
    const provider = HOSTS[host];
    if (provider && provider !== "ignorar") assert.ok(privacy.includes(provider), `A política não menciona ${provider} (${host})`);
  }
});

test("todos os fornecedores listados aparecem no texto", () => {
  for (const p of PROVIDERS) assert.ok(privacy.includes(p), p);
});

test("a política cobre emoções, terceiros, IA, retenção, direitos e idade", () => {
  for (const must of ["estado emocional", "dados sensíveis", "pessoa de confiança", "Outras pessoas", "inteligência artificial".toLowerCase(), "90 dias", "365 dias", "Eliminar a minha conta", "Descarregar os meus dados", "Agência de Proteção de Dados", `${MIN_AGE} anos`, "consentimento"]) {
    assert.ok(privacy.toLowerCase().includes(must.toLowerCase()), `falta: ${must}`);
  }
});

test("os termos cobrem risco, não ser aconselhamento, pagamentos, reembolso e lei aplicável", () => {
  for (const must of ["perder todo o capital", "não é corretora", "não dá sinais", "Multicaixa", "Paddle", "Reembolsos", JURISDICTION, `${MIN_AGE} anos`, "Política de Privacidade"]) assert.ok(terms.toLowerCase().includes(must.toLowerCase()), `falta: ${must}`);
});

test("o contacto aparece e não ficam campos por preencher", () => {
  for (const text of [privacy, terms]) {
    assert.ok(text.includes(contact.email) && text.includes(contact.name));
    assert.doesNotMatch(text, /\[PREENCHER|\[CONFIRMAR|TODO|undefined/);
  }
  const semContacto = legalText(privacyDoc({ name: "", email: "" }));
  assert.doesNotMatch(semContacto, /undefined|\[\s*\]/);
});

test("a versão é uma data", () => assert.match(LEGAL_VERSION, /^\d{4}-\d{2}-\d{2}$/));

test("o que a política promete existe na app", () => {
  const account = readFileSync("src/screens/Account.tsx", "utf8");
  for (const feature of ["Descarregar os meus dados", "Apagar todos os meus dados", "Eliminar a minha conta"]) assert.ok(account.includes(feature), feature);
  assert.ok(readFileSync("api/account.ts", "utf8").includes("auth/v1/admin/users"));
});
