// Junta traduções novas (JSON) a src/i18n/<lang>.ts. Uso: tsx scripts/i18n-merge.mts <lang> <ficheiro.json>
import { readFileSync, writeFileSync } from "node:fs";
const [lang, file] = process.argv.slice(2);
const old = (await import(`../src/i18n/${lang}.ts`)).default as Record<string, string>;
const add = JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;
const all = { ...old, ...add };
const body = Object.entries(all).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n");
writeFileSync(`src/i18n/${lang}.ts`, `const d: Record<string, string> = {\n${body}\n};\nexport default d;\n`);
console.log(lang, Object.keys(all).length);
