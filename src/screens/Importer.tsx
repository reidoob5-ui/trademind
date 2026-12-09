import { useState } from "react";
import { buildImportedSession, sanitizeTrades, type Trade } from "../../shared/history";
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

export default function Importer({ profile, canUse, onSave }: { profile: Profile; canUse: boolean; onSave: (day: Day) => void }) {
  const [trades, setTrades] = useState<Trade[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [balance, setBalance] = useState("");

  if (!canUse)
    return (
      <section className="panel">
        <div className="section-kicker">IMPORTAR HISTÓRICO</div>
        <h2>Foto do histórico</h2>
        <p className="lead">Tira um print do histórico da tua corretora e eu leio as operações. Precisas de conta e de ter aceitado a IA no plano, porque a imagem passa por um serviço de IA.</p>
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
      if (r.unreadable || !list.length) setError("Não consegui ler operações nesta imagem. Tenta um print mais nítido, só com a lista de operações.");
      else setTrades(list);
    } catch {
      setError("Não consegui ler a imagem agora. Tenta de novo daqui a pouco.");
    } finally {
      setBusy(false);
    }
  }

  const edit = (i: number, patch: Partial<Trade>) => setTrades((t) => t && t.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const start = Number(balance.replace(",", "."));

  return (
    <section className="panel">
      <div className="section-kicker">IMPORTAR HISTÓRICO</div>
      <h2>Foto do histórico</h2>
      <p className="lead">Tira um print só da lista de operações. Corta o que mostre nome, e-mail ou número de conta. A imagem não fica guardada.</p>
      <input type="file" accept="image/*" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} aria-label="Escolher o print do histórico" />
      {busy && <p className="small" role="status">A ler o print...</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {trades && (
        <>
          <p className="notice">A leitura pode falhar. Confere cada linha e corrige o que estiver errado antes de guardar.</p>
          <table>
            <thead><tr><th>#</th><th>Hora</th><th>Entrada</th><th>Resultado ({profile.currency})</th><th /></tr></thead>
            <tbody>
              {trades.map((t, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td><input value={t.time ?? ""} placeholder="HH:MM" aria-label={`Hora ${i + 1}`} onChange={(e) => edit(i, { time: e.target.value || undefined })} /></td>
                  <td><input type="number" value={t.stake ?? ""} aria-label={`Entrada ${i + 1}`} onChange={(e) => edit(i, { stake: e.target.value === "" ? undefined : Number(e.target.value) })} /></td>
                  <td><input type="number" value={t.pnl} aria-label={`Resultado ${i + 1}`} onChange={(e) => edit(i, { pnl: Number(e.target.value) })} /></td>
                  <td><button type="button" className="link-button" onClick={() => setTrades(trades.filter((_, j) => j !== i))}>Tirar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <label className="field"><span>Banca antes destas operações ({profile.currency})</span><input type="number" inputMode="decimal" min={0} value={balance} onChange={(e) => setBalance(e.target.value)} /></label>
          <button
            type="button"
            className="primary-button"
            disabled={!(start > 0) || !trades.length}
            onClick={() => {
              const clean = sanitizeTrades(trades);
              const now = new Date();
              onSave({ date: dateKey(now), feeling: "calm", session: buildImportedSession(profile, clean, start, now), askMood: false, cooldownUntil: 0, followedPlan: null, startedAt: Date.now(), note: "Importado de um print do histórico.", imported: true });
            }}
          >
            Guardar no diário
          </button>
        </>
      )}
    </section>
  );
}
