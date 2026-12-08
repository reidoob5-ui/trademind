import { useState } from "react";
import { MAX_RISK_PCT, breakEvenRate, profileErrors } from "../../shared/management";
import type { Method, Profile } from "../../shared/types";

const DEFAULTS: Profile = {
  strategy: "price_action", indicators: "", setupRules: [], method: "fixed", currency: "USD",
  startingBalance: 100, riskPct: 2, payoutPct: 80, stopWins: 5, stopLosses: 1, sorosLevels: 2,
};

const STRATEGIES = { price_action: "Price action", volume_profile: "Volume profile", indicators: "Indicadores" } as const;
const METHODS: Record<Method, [string, string]> = {
  fixed: ["Mão fixa", "O mesmo valor em todas as entradas."],
  percent: ["Percentual da banca", "Sobe quando a banca sobe, desce quando desce."],
  soros: ["Soros", "Depois de um win, reinveste o lucro. Um loss volta à base."],
};
const PRESETS: [number, number][] = [[5, 1], [3, 1], [2, 1], [3, 2]];

export default function ProfileForm({ initial, account, consented, onSave }: { initial: Profile | null; account: boolean; consented: boolean; onSave: (p: Profile) => void }) {
  const [p, setP] = useState<Profile>(initial ?? DEFAULTS);
  const [rules, setRules] = useState(p.setupRules.join("\n"));
  const [consent, setConsent] = useState(consented);
  const [error, setError] = useState("");
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((c) => ({ ...c, [k]: v }));
  const num = (k: "startingBalance" | "riskPct" | "payoutPct" | "stopWins" | "stopLosses" | "sorosLevels", label: string, step = 1) => (
    <label className="field">
      <span>{label}</span>
      <input type="number" inputMode="decimal" step={step} min={0} value={Number.isNaN(p[k]) ? "" : p[k]} onChange={(e) => set(k, e.target.value === "" ? NaN : Number(e.target.value))} />
    </label>
  );

  function submit() {
    const profile = { ...p, setupRules: rules.split("\n").map((r) => r.trim()).filter(Boolean) };
    const first = profileErrors(profile)[0] ?? (consent ? "" : "Precisamos do teu consentimento para guardar os dados.");
    setError(first);
    if (!first) onSave(profile);
  }

  return (
    <section className="panel">
      <div className="section-kicker">O TEU PLANO</div>
      <h2>Define as regras de cabeça fria</h2>
      <p className="helper">É este plano que te vai segurar quando a emoção apertar.</p>

      <h3>Como operas?</h3>
      <div className="chips">
        {Object.entries(STRATEGIES).map(([k, label]) => (
          <button type="button" key={k} aria-pressed={p.strategy === k} onClick={() => set("strategy", k as Profile["strategy"])}>{label}</button>
        ))}
      </div>
      {p.strategy !== "price_action" && (
        <label className="field">
          <span>{p.strategy === "indicators" ? "Quais indicadores usas?" : "O que olhas no volume profile?"}</span>
          <input value={p.indicators} placeholder={p.strategy === "indicators" ? "Ex.: EMA 20, RSI" : "Ex.: POC, área de valor"} onChange={(e) => set("indicators", e.target.value)} />
        </label>
      )}
      <label className="field">
        <span>Quando é que uma entrada é válida? Uma regra por linha.</span>
        <textarea rows={4} value={rules} placeholder={"Tendência definida no M15\nPreço rejeitou a zona\nSem notícia forte nos próximos 30 min"} onChange={(e) => setRules(e.target.value)} />
      </label>

      <h3>Gerenciamento</h3>
      <div className="options">
        {Object.entries(METHODS).map(([k, [name, text]]) => (
          <button type="button" key={k} aria-pressed={p.method === k} onClick={() => set("method", k as Method)}><b>{name}</b><span>{text}</span></button>
        ))}
      </div>
      <p className="small">Não há martingale: aumentar a mão para recuperar um loss é o caminho mais rápido para perder a banca.</p>

      <h3>Stop do dia (wins x losses)</h3>
      <div className="chips">
        {PRESETS.map(([w, l]) => (
          <button type="button" key={`${w}x${l}`} aria-pressed={p.stopWins === w && p.stopLosses === l} onClick={() => setP((c) => ({ ...c, stopWins: w, stopLosses: l }))}>{w}x{l}</button>
        ))}
      </div>
      <div className="grid">
        {num("stopWins", "Parar após quantos wins")}
        {num("stopLosses", "Parar após quantos losses")}
        {num("startingBalance", "Valor inicial")}
        <label className="field">
          <span>Moeda</span>
          <select value={p.currency} onChange={(e) => set("currency", e.target.value)}>
            <option>USD</option><option>AOA</option><option>EUR</option><option>BRL</option>
          </select>
        </label>
        {num("riskPct", `Entrada (% da banca, máx. ${MAX_RISK_PCT})`, 0.5)}
        {num("payoutPct", "Retorno por win (% do arriscado)")}
        {p.method === "soros" && num("sorosLevels", "Níveis de Soros (1 a 3)")}
      </div>
      {p.payoutPct > 0 && (
        <p className="notice">Com {p.payoutPct}% de retorno, precisas de acertar mais de <b>{breakEvenRate(p.payoutPct)}%</b> das vezes só para não perder. Nenhum gerenciamento muda isso.</p>
      )}

      <label className="check-row">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Aceito guardar o meu plano, o resultado do check-in e o diário {account ? "neste aparelho e na minha conta (servidor Supabase)" : "neste aparelho"}, com histórico de até 90 dias. Posso apagar tudo quando quiser.</span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="primary-button" onClick={submit}>Guardar o meu plano</button>
    </section>
  );
}
