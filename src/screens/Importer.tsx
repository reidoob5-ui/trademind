import { useState } from "react";
import { t } from "../i18n";
import { buildImportedSession, sanitizeTrades, type Trade } from "../../shared/history";
import { parseTradeCsv, type CsvTrade } from "../../shared/trade-csv";
import { balanceOf } from "../../shared/management";
import type { Profile } from "../../shared/types";
import { readHistory } from "../ai";
import { dateKey, type Day } from "../storage";

/** Reduz o print antes de enviar: menos dados a viajar e menos custo. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export default function Importer({ profile, canUse, onSave }: { profile: Profile; canUse: boolean; onSave: (days: Day[]) => void }) {
  const [trades, setTrades] = useState<Trade[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [balance, setBalance] = useState("");
  const [csvTrades, setCsvTrades] = useState<CsvTrade[] | null>(null);
  const [csvError, setCsvError] = useState("");
  const [csvBalance, setCsvBalance] = useState("");

  if (!canUse)
    return (
      <section className="panel">
        <div className="section-kicker">{t("IMPORTAR HISTÓRICO")}</div>
        <h2>{t("Foto do histórico")}</h2>
        <p className="lead">{t("Tira um print do histórico da tua corretora e eu leio as operações. Precisas de conta e de ter aceitado a IA no plano, porque a imagem passa por um serviço de IA.")}</p>
      </section>
    );

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    setTrades(null);
    try {
      const r = await readHistory(await shrink(file));
      const list = sanitizeTrades(r.trades);
      if (r.unreadable || !list.length) setError(t("Não consegui ler operações nesta imagem. Tenta um print mais nítido, só com a lista de operações."));
      else setTrades(list);
    } catch {
      setError(t("Não consegui ler a imagem agora. Tenta de novo daqui a pouco."));
    } finally {
      setBusy(false);
    }
  }

  async function pickCsv(file: File | undefined) {
    if (!file) return;
    setCsvError("");
    setCsvTrades(null);
    try {
      setCsvTrades(parseTradeCsv(await file.text()));
    } catch (reason) {
      setCsvError(reason instanceof Error ? reason.message : t("Não consegui ler este CSV."));
    }
  }

  const edit = (i: number, patch: Partial<Trade>) => setTrades((cur) => cur && cur.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const start = Number(balance.replace(",", "."));
  const csvStart = Number(csvBalance.replace(",", "."));
  const csvValid = !!csvTrades?.length && csvTrades.every((trade) =>
    Number.isFinite(trade.pnl) && Math.abs(trade.pnl) <= 1e9 &&
    (trade.stake === undefined || (Number.isFinite(trade.stake) && trade.stake >= 0)) &&
    (trade.time === undefined || /^([01]\d|2[0-3]):[0-5]\d$/.test(trade.time)),
  );

  function saveCsv() {
    if (!csvTrades || !csvValid || !(csvStart > 0)) return;
    const groups = new Map<string, CsvTrade[]>();
    for (const trade of csvTrades) groups.set(trade.date, [...(groups.get(trade.date) ?? []), trade]);
    let runningBalance = csvStart;
    const imported: Day[] = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, dailyTrades]) => {
      const [year, month, dayOfMonth] = date.split("-").map(Number);
      const started = new Date(year, month - 1, dayOfMonth, 12);
      const session = buildImportedSession(profile, dailyTrades, runningBalance, started, "csv");
      runningBalance = balanceOf(session);
      return {
        date,
        feeling: "calm",
        session,
        askMood: false,
        cooldownUntil: 0,
        followedPlan: null,
        startedAt: started.getTime(),
        note: t("Operações importadas de CSV e confirmadas pelo trader."),
        imported: true,
      };
    });
    onSave(imported);
  }

  return (
    <section className="panel">
      <div className="section-kicker">{t("IMPORTAR HISTÓRICO")}</div>
      <h2>{t("O teu diário, operação por operação")}</h2>
      <p className="lead">{t("Importa um CSV exportado pela corretora sem partilhar credenciais. Confere as linhas antes de guardar. Também podes usar uma foto do histórico com IA.")}</p>
      <div className="deeper">
        <h3>{t("Importar CSV (sem IA)")}</h3>
        <p className="small">{t("O ficheiro precisa de colunas Data e Resultado/PnL. Entrada e Hora são opcionais. Não é feita ligação à corretora.")}</p>
        <label className="field">
          <span>{t("Escolher ficheiro CSV")}</span>
          <input type="file" accept=".csv,text/csv" onChange={(event) => pickCsv(event.target.files?.[0])} aria-label={t("Escolher ficheiro CSV")} />
        </label>
        {csvError && <p className="error" role="alert">{csvError}</p>}
        {csvTrades && (
          <>
            <p className="notice">{t("Confirma os resultados. As linhas são agrupadas por data e a banca é recalculada pela ordem do ficheiro; informa a banca antes da primeira data.")}</p>
            <div className="table-scroll">
              <table>
                <thead><tr><th>#</th><th>{t("Data")}</th><th>{t("Hora")}</th><th>{t("Entrada")}</th><th>{t("Resultado ({currency})", { currency: profile.currency })}</th><th /></tr></thead>
                <tbody>
                  {csvTrades.map((trade, index) => (
                    <tr key={`${trade.date}-${index}`}>
                      <td>{index + 1}</td><td>{trade.date}</td>
                      <td><input value={trade.time ?? ""} placeholder="—" aria-label={t("Hora CSV {n}", { n: index + 1 })} onChange={(event) => setCsvTrades((current) => current?.map((row, i) => i === index ? { ...row, time: event.target.value || undefined } : row) ?? null)} /></td>
                      <td><input type="number" value={trade.stake ?? ""} aria-label={t("Entrada CSV {n}", { n: index + 1 })} onChange={(event) => setCsvTrades((current) => current?.map((row, i) => i === index ? { ...row, stake: event.target.value === "" ? undefined : Number(event.target.value) } : row) ?? null)} /></td>
                      <td><input type="number" value={trade.pnl} aria-label={t("Resultado CSV {n}", { n: index + 1 })} onChange={(event) => setCsvTrades((current) => current?.map((row, i) => i === index ? { ...row, pnl: Number(event.target.value) } : row) ?? null)} /></td>
                      <td><button type="button" className="link-button" onClick={() => setCsvTrades(csvTrades.filter((_, i) => i !== index))}>{t("Tirar")}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label className="field"><span>{t("Banca antes da primeira data ({currency})", { currency: profile.currency })}</span><input type="number" inputMode="decimal" min={0} value={csvBalance} onChange={(event) => setCsvBalance(event.target.value)} /></label>
            {!csvValid && <p className="error" role="alert">{t("Corrige ou remove os valores inválidos antes de guardar.")}</p>}
            <button type="button" className="primary-button" disabled={!csvValid || !(csvStart > 0)} onClick={saveCsv}>{t("Guardar operações no diário")}</button>
          </>
        )}
      </div>
      <div className="deeper">
        <h3>{t("Importar foto do histórico")}</h3>
        {!canUse && <p className="small">{t("A leitura por IA exige conta e consentimento de IA. A importação CSV acima funciona sem IA.")}</p>}
        <p className="small">{t("Corta nomes, e-mails e números de conta antes de escolher o print. A imagem não fica guardada.")}</p>
        <input type="file" accept="image/*" disabled={!canUse || busy} onChange={(e) => pick(e.target.files?.[0])} aria-label={t("Escolher o print do histórico")} />
      {busy && <p className="small" role="status">{t("A ler o print...")}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {trades && (
        <>
          <p className="notice">{t("A leitura pode falhar. Confere cada linha e corrige o que estiver errado antes de guardar.")}</p>
          <table>
            <thead><tr><th>#</th><th>{t("Hora")}</th><th>{t("Entrada")}</th><th>{t("Resultado ({currency})", { currency: profile.currency })}</th><th /></tr></thead>
            <tbody>
              {trades.map((trade, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td><input value={trade.time ?? ""} placeholder="HH:MM" aria-label={t("Hora {n}", { n: i + 1 })} onChange={(e) => edit(i, { time: e.target.value || undefined })} /></td>
                  <td><input type="number" value={trade.stake ?? ""} aria-label={t("Entrada {n}", { n: i + 1 })} onChange={(e) => edit(i, { stake: e.target.value === "" ? undefined : Number(e.target.value) })} /></td>
                  <td><input type="number" value={trade.pnl} aria-label={t("Resultado {n}", { n: i + 1 })} onChange={(e) => edit(i, { pnl: Number(e.target.value) })} /></td>
                  <td><button type="button" className="link-button" onClick={() => setTrades(trades.filter((_, j) => j !== i))}>{t("Tirar")}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <label className="field"><span>{t("Banca antes destas operações ({currency})", { currency: profile.currency })}</span><input type="number" inputMode="decimal" min={0} value={balance} onChange={(e) => setBalance(e.target.value)} /></label>
          <button
            type="button"
            className="primary-button"
            disabled={!(start > 0) || !trades.length}
            onClick={() => {
              const clean = sanitizeTrades(trades);
              const now = new Date();
              onSave([{ date: dateKey(now), feeling: "calm", session: buildImportedSession(profile, clean, start, now), askMood: false, cooldownUntil: 0, followedPlan: null, startedAt: Date.now(), note: t("Importado de um print do histórico."), imported: true }]);
            }}
          >
            {t("Guardar no diário")}
          </button>
        </>
      )}
      </div>
    </section>
  );
}
