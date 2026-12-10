/** Horas de sono a partir de texto livre. Só aritmética: a classificação final continua a ser do código. */
export type SleepBand = "under4" | "4to6" | "over6";

const clean = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const WORDS: Record<string, number> = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12 };

/** "20h", "20:30", "8 da noite", "6h30", "meia-noite" → minutos desde as 00:00. */
function clock(raw: string): number | null {
  const t = clean(raw);
  if (/meia[- ]noite/.test(t)) return 0;
  if (/meio[- ]dia/.test(t)) return 12 * 60;
  const m = t.match(/(\d{1,2})\s*(?:h|:|horas?)\s*(\d{2})?/) ?? t.match(/(\d{1,2})\b/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 24 || min > 59) return null;
  if (/\b(noite|tarde)\b/.test(t) && h < 12 && h >= 5) h += 12;
  return (h % 24) * 60 + min;
}

/** Duração em horas, ou null se não der para perceber. Aceita "das 20h às 6h", "dormi 5 horas", "6h30", "5 horas e meia". */
export function sleepHours(text: string): number | null {
  const t = clean(text);
  const range = t.match(/(?:das?|desde(?: as)?)\s+(.+?)\s+(?:as|ate(?: as)?|a)\s+(.+)/);
  if (range) {
    const a = clock(range[1]);
    const b = clock(range[2]);
    if (a !== null && b !== null) return (((b - a) % 1440) + 1440) % 1440 / 60 || null;
  }
  const words = t.replace(/\b(zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\b/g, (w) => String(WORDS[w]));
  const hm = words.match(/(\d{1,2})\s*(?:h|horas?)\s*(?:e\s*)?(\d{1,2})\b(?!\s*(?:h|horas?))/);
  if (hm && Number(hm[2]) < 60 && !/\bmeia\b/.test(words)) return Number(hm[1]) + Number(hm[2]) / 60;
  const hours = words.match(/(\d{1,2}(?:[.,]\d+)?)\s*(?:h|horas?)?/);
  if (!hours) return null;
  const n = Number(hours[1].replace(",", "."));
  if (n > 16) return null;
  if (/\bmais de\b/.test(words)) return n + 0.5;
  if (/\bmenos de\b/.test(words)) return Math.max(0, n - 0.5);
  return n + (/\be\s+meia\b/.test(words) ? 0.5 : 0) + (/\be\s+um\s+quarto\b/.test(words) ? 0.25 : 0);
}

export function sleepBand(hours: number): SleepBand {
  return hours < 4 ? "under4" : hours <= 6 ? "4to6" : "over6";
}

/** Texto → faixa de sono, ou undefined. Em dúvida não adivinha: o chamador pede para tocar numa opção. */
export function parseSleep(text: string): SleepBand | undefined {
  if (/\b(nao dormi|nada|zero)\b/.test(clean(text))) return "under4";
  const h = sleepHours(text);
  return h === null ? undefined : sleepBand(h);
}
