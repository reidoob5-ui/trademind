import { t } from "./t.js";
export interface CsvTrade {
  date: string;
  time?: string;
  stake?: number;
  pnl: number;
}

const MAX_FILE_CHARS = 2_000_000;
const MAX_ROWS = 5_000;
const HEADER_ALIASES = {
  date: ["date", "data", "datetime", "timestamp", "datahora", "date time"],
  time: ["time", "hora", "horario"],
  stake: ["stake", "entrada", "valor entrada", "amount", "investment"],
  pnl: ["pnl", "p&l", "result", "resultado", "lucro", "profit", "net pnl", "resultado liquido", "valor resultado"],
};

function normalizeHeader(value: string): string {
  return value.trim().toLocaleLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function rowsOf(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell.length === 0) quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error(t("O CSV tem aspas sem par. Exporta o ficheiro novamente e tenta outra vez."));
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function delimiterOf(header: string): string {
  let best = ",";
  let count = -1;
  for (const candidate of [",", ";", "\t"]) {
    let n = 0;
    let quoted = false;
    for (let i = 0; i < header.length; i++) {
      if (header[i] === '"' && header[i + 1] === '"' && quoted) i++;
      else if (header[i] === '"') quoted = !quoted;
      else if (!quoted && header[i] === candidate) n++;
    }
    if (n > count) {
      best = candidate;
      count = n;
    }
  }
  return best;
}

function column(headers: string[], kind: keyof typeof HEADER_ALIASES): number {
  return headers.findIndex((header) => HEADER_ALIASES[kind].some((alias) => header === alias || header.startsWith(`${alias} (`)));
}

function numberOf(raw: string): number | null {
  let value = raw.trim().replace(/[\s\u00a0$€£A-Za-z]/g, "");
  if (!value) return null;
  const comma = value.lastIndexOf(",");
  const dot = value.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    value = value.replace(/[,.]/g, (separator) => separator === decimal ? "." : "");
  } else if (comma >= 0) value = value.replace(",", ".");
  const parsed = Number(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= 1e9 ? Math.round(parsed * 100) / 100 : null;
}

function dateAndTime(rawDate: string, rawTime: string): { date: string; time?: string } | null {
  const value = rawDate.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{2}))?/.exec(value);
  const dmy = /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})(?:[T\s]+(\d{1,2}):(\d{2}))?/.exec(value);
  const match = iso ?? dmy;
  if (!match) return null;
  const year = Number(iso ? match[1] : match[3]);
  const month = Number(iso ? match[2] : match[2]);
  const day = Number(iso ? match[3] : match[1]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;

  const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const rawTimeValue = rawTime.trim() || (match[4] ? `${match[4]}:${match[5]}` : "");
  const timeParts = /^(\d{1,2}):([0-5]\d)$/.exec(rawTimeValue);
  if (rawTimeValue && (!timeParts || Number(timeParts[1]) > 23)) return null;
  const time = timeParts ? `${String(Number(timeParts[1])).padStart(2, "0")}:${timeParts[2]}` : "";
  return { date, ...(time ? { time } : {}) };
}

/** Lê um CSV sem enviar dados a terceiros; o trader confirma as linhas antes de as guardar. */
export function parseTradeCsv(input: string): CsvTrade[] {
  const text = input.replace(/^\uFEFF/, "");
  if (!text.trim()) throw new Error(t("O ficheiro CSV está vazio."));
  if (text.length > MAX_FILE_CHARS) throw new Error(t("O ficheiro é demasiado grande. O limite é 2 MB."));

  const delimiter = delimiterOf(text.split(/\r?\n/, 1)[0]);
  const rows = rowsOf(text, delimiter);
  if (rows.length < 2) throw new Error(t("O CSV precisa de um cabeçalho e pelo menos uma operação."));
  if (rows.length - 1 > MAX_ROWS) throw new Error(t("O CSV ultrapassa o limite de {max} operações.", { max: MAX_ROWS }));

  const headers = rows[0].map(normalizeHeader);
  const dateIndex = column(headers, "date");
  const pnlIndex = column(headers, "pnl");
  const timeIndex = column(headers, "time");
  const stakeIndex = column(headers, "stake");
  if (dateIndex < 0 || pnlIndex < 0) throw new Error(t("O CSV precisa de colunas Data e Resultado/PnL."));

  return rows.slice(1).map((row, index) => {
    const line = index + 2;
    const parsedDate = dateAndTime(row[dateIndex] ?? "", timeIndex >= 0 ? row[timeIndex] ?? "" : "");
    const pnl = numberOf(row[pnlIndex] ?? "");
    const stake = stakeIndex >= 0 && row[stakeIndex]?.trim() ? numberOf(row[stakeIndex]) : null;
    if (!parsedDate) throw new Error(t("A data ou hora da linha {line} não é válida.", { line }));
    if (pnl === null) throw new Error(t("O resultado numérico da linha {line} não é válido.", { line }));
    if (stakeIndex >= 0 && row[stakeIndex]?.trim() && (stake === null || stake < 0)) throw new Error(t("O valor de entrada da linha {line} não é válido.", { line }));
    return { ...parsedDate, pnl, ...(stake !== null ? { stake } : {}) };
  });
}
