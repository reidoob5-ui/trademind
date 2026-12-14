// Lista os textos em português marcados com t("...") e os dos planos. Uso: node scripts/i18n-keys.mjs > keys.json
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
const keys = new Set();
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!p.includes("i18n")) walk(p); } else if (/\.tsx?$/.test(f)) { const s = readFileSync(p, "utf8"); for (const m of s.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`)); for (const m of s.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) void m; } } };
walk("src");
const plans = readFileSync("shared/plans.ts", "utf8");
for (const m of plans.matchAll(/(?:name|tagline|inherits|text): "((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
for (const k of ["Pro", "Hoje", "Noite 1001", "Diário", "Evolução", "Conversar", "Importar", "Meu plano", "Conta & dados", "Planos", "Admin", "Básico", "Premium"]) keys.add(k);
// STEPS da Landing (textos em arrays)
const land = readFileSync("src/screens/Landing.tsx", "utf8");
for (const m of land.matchAll(/\["((?:[^"\\]|\\.)*)", "((?:[^"\\]|\\.)*)"\]/g)) { keys.add(m[1]); keys.add(m[2]); }
console.log(JSON.stringify([...keys].sort(), null, 1));
