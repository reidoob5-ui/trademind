import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Activity, ArrowRight, Brain, CheckCircle2, Clock3, HeartPulse, LockKeyhole, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { ANXIETY_QUESTIONS, ANXIETY_SCALE, CONCENTRATION_CHALLENGES } from "../../shared/readiness";
import { supabase } from "../lib/supabase";

type Props = { accessToken: string; onRestart: () => void };
type TestResult = { id: string; concentration_score: number; anxiety_score: number; concentration_passed: boolean; anxiety_passed: boolean; both_passed: boolean; valid_until: string };
type Plan = { id: string; starting_balance: number; currency: "AOA" | "USD" | "EUR"; risk_per_trade_percent: number; max_daily_loss_percent: number; max_trades_per_day: number; created_at: string };

export default function TradingReadinessFlow({ accessToken, onRestart }: Props) {
  const [stage, setStage] = useState<"loading" | "concentration" | "anxiety" | "checking" | "failed" | "management" | "saved">("loading");
  const [concentrationAnswers, setConcentrationAnswers] = useState<number[]>(Array(8).fill(-1));
  const [anxietyAnswers, setAnxietyAnswers] = useState<number[]>(Array(8).fill(-1));
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(90);
  const [balance, setBalance] = useState("100000");
  const [currency, setCurrency] = useState<"AOA" | "USD" | "EUR">("AOA");
  const [risk, setRisk] = useState("1");
  const [dailyLoss, setDailyLoss] = useState("3");
  const [maxTrades, setMaxTrades] = useState("3");

  useEffect(() => {
    let active = true;
    async function restore() {
      if (!supabase) { setError("A ligação à base de dados não está disponível."); setStage("concentration"); return; }
      const { data: checks, error: checkError } = await supabase.from("readiness_checks")
        .select("id,concentration_score,anxiety_score,concentration_passed,anxiety_passed,valid_until")
        .gt("valid_until", new Date().toISOString()).order("created_at", { ascending: false }).limit(1);
      if (!active) return;
      if (checkError) { setError("Não foi possível confirmar os teus testes anteriores."); setStage("concentration"); return; }
      const latest = checks?.[0] as TestResult | undefined;
      if (latest?.concentration_passed && latest?.anxiety_passed) {
        setTestResult({ ...latest, both_passed: true });
        const { data: plans } = await supabase.from("management_plans")
          .select("id,starting_balance,currency,risk_per_trade_percent,max_daily_loss_percent,max_trades_per_day,created_at")
          .eq("readiness_check_id", latest.id).order("created_at", { ascending: false }).limit(1);
        if (!active) return;
        if (plans?.[0]) { setPlan(plans[0] as Plan); setStage("saved"); }
        else setStage("management");
      } else setStage("concentration");
    }
    restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (stage !== "concentration" || remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [stage, remaining]);

  const answeredConcentration = useMemo(() => concentrationAnswers.every(value => value >= 0), [concentrationAnswers]);
  const answeredAnxiety = useMemo(() => anxietyAnswers.every(value => value >= 0), [anxietyAnswers]);
  const money = (value: number) => new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0);
  const perTrade = Number(balance) * Number(risk) / 100;
  const dailyLimit = Number(balance) * Number(dailyLoss) / 100;

  async function submitTests() {
    if (!answeredAnxiety || !answeredConcentration) return;
    setBusy(true); setError(""); setStage("checking");
    try {
      const response = await fetch("/api/readiness-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ concentrationAnswers, anxietyAnswers })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível validar os testes.");
      const normalized = { ...data, both_passed: Boolean(data.both_passed) } as TestResult;
      setTestResult(normalized);
      setStage(normalized.both_passed ? "management" : "failed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
      setStage("anxiety");
    } finally { setBusy(false); }
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!testResult?.both_passed) { setError("Os dois testes precisam estar aprovados."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/management-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          readinessCheckId: testResult.id, startingBalance: Number(balance), currency,
          riskPerTradePercent: Number(risk), maxDailyLossPercent: Number(dailyLoss), maxTradesPerDay: Number(maxTrades)
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível guardar o gerenciamento.");
      setPlan(data.plan as Plan); setStage("saved");
    } catch (err) { setError(err instanceof Error ? err.message : "Ocorreu um erro."); }
    finally { setBusy(false); }
  }

  function retryTests() {
    setConcentrationAnswers(Array(8).fill(-1)); setAnxietyAnswers(Array(8).fill(-1));
    setRemaining(90); setTestResult(null); setError(""); setStage("concentration");
  }

  return <section className="assessment-card readiness-card">
    <div className="section-kicker">PORTA DE PRONTIDÃO TRADEMIND</div>
    {stage === "loading" && <div className="gate-loading"><Activity className="spin" size={24}/> A verificar a tua última avaliação...</div>}
    {stage === "concentration" && <>
      <div className="gate-heading"><span className="gate-icon"><Brain size={22}/></span><div><h2>Teste de concentração</h2><p>Parte 1 de 2 · Atenção e precisão</p></div><span className="gate-step">01 / 02</span></div>
      <p className="gate-copy">Em cada linha, conta apenas os losangos ◆. Ignora os outros símbolos e seleciona a quantidade correta. Tens 90 segundos como referência de ritmo; se o tempo terminar, podes concluir as respostas sem pressa.</p>
      <div className="timer-pill"><Clock3 size={15}/> {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")} <span>{remaining === 0 ? "Tempo de referência terminado" : "Tempo de referência"}</span></div>
      <div className="focus-grid">{CONCENTRATION_CHALLENGES.map((item, index) => <div className="focus-task" key={index}><div className="focus-task-top"><span>DESAFIO {String(index + 1).padStart(2, "0")}</span><b>{item.sequence}</b></div><label>Quantos losangos viste?<select value={concentrationAnswers[index] < 0 ? "" : concentrationAnswers[index]} onChange={event => setConcentrationAnswers(current => current.map((value, i) => i === index ? Number(event.target.value) : value))}><option value="">Selecionar</option>{[0,1,2,3,4,5,6].map(value => <option value={value} key={value}>{value}</option>)}</select></label></div>)}</div>
      <div className="gate-progress"><span>{concentrationAnswers.filter(value => value >= 0).length} de 8 respostas</span><div><i style={{ width: `${concentrationAnswers.filter(value => value >= 0).length / 8 * 100}%` }}/></div></div>
      <button className="primary-button" disabled={!answeredConcentration} onClick={() => setStage("anxiety")}>Concluir concentração <ArrowRight size={18}/></button>
    </>}
    {stage === "anxiety" && <>
      <div className="gate-heading"><span className="gate-icon anxiety"><HeartPulse size={22}/></span><div><h2>Teste de estado emocional</h2><p>Parte 2 de 2 · Tensão e pressão percebida</p></div><span className="gate-step">02 / 02</span></div>
      <p className="gate-copy">Pensa em como te tens sentido recentemente, especialmente quando preparas ou fazes trading. Não há respostas certas. Este questionário não diagnostica ansiedade clínica; procura sinais de tensão que podem influenciar decisões.</p>
      <div className="anxiety-questions">{ANXIETY_QUESTIONS.map((question, index) => <div className="anxiety-question" key={index}><h3><span>{String(index + 1).padStart(2, "0")}</span>{question}</h3><div className="anxiety-scale">{ANXIETY_SCALE.map((label, value) => <button type="button" key={label} aria-pressed={anxietyAnswers[index] === value} className={anxietyAnswers[index] === value ? "anxiety-choice selected" : "anxiety-choice"} onClick={() => setAnxietyAnswers(current => current.map((answer, i) => i === index ? value : answer))}><b>{value}</b><span>{label}</span></button>)}</div></div>)}</div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="gate-actions"><button className="back-link" onClick={() => setStage("concentration")}>Voltar ao teste anterior</button><button className="primary-button" disabled={!answeredAnxiety || busy} onClick={submitTests}>{busy ? "A validar..." : "Validar os dois testes"} <ArrowRight size={18}/></button></div>
    </>}
    {stage === "checking" && <div className="gate-loading"><Activity className="spin" size={24}/> A validar os teus resultados em segurança...</div>}
    {stage === "failed" && testResult && <>
      <div className="gate-result-icon failed"><ShieldAlert size={30}/></div><h2 className="gate-result-title">Acesso ao gerenciamento bloqueado</h2><p className="gate-copy">Para proteger as tuas decisões, precisas de passar nos dois testes. Podes rever o resultado e repetir a avaliação quando estiveres preparado.</p>
      <div className="test-results"><div className={testResult.concentration_passed ? "test-result passed" : "test-result failed"}><Brain size={20}/><div><strong>Concentração</strong><small>{testResult.concentration_passed ? "Aprovado" : "Não aprovado"}</small></div><b>{testResult.concentration_score}/100</b></div><div className={testResult.anxiety_passed ? "test-result passed" : "test-result failed"}><HeartPulse size={20}/><div><strong>Estado emocional</strong><small>{testResult.anxiety_passed ? "Dentro da faixa definida" : "Sinais de tensão elevados"}</small></div><b>{testResult.anxiety_score}/100</b></div></div>
      <p className="gate-note">A pontuação emocional representa respostas autorrelatadas, não um diagnóstico. Faz uma pausa se sentires pressão ou desconforto.</p>
      <button className="primary-button" onClick={retryTests}>Repetir os dois testes <RefreshCw size={17}/></button>
    </>}
    {stage === "management" && testResult?.both_passed && <>
      <div className="gate-result-icon passed"><CheckCircle2 size={30}/></div><h2 className="gate-result-title">Aprovado nos dois testes</h2><p className="gate-copy">Concluíste os testes de concentração e estado emocional. Agora podes configurar os limites da tua sessão. A aprovação não garante resultados nem elimina o risco de mercado.</p>
      <div className="test-results compact"><div className="test-result passed"><Brain size={19}/><div><strong>Concentração</strong><small>Aprovado</small></div><b>{testResult.concentration_score}/100</b></div><div className="test-result passed"><HeartPulse size={19}/><div><strong>Estado emocional</strong><small>Dentro da faixa definida</small></div><b>{testResult.anxiety_score}/100</b></div></div>
      <form className="management-form" onSubmit={savePlan}>
        <div className="management-heading"><div className="section-kicker">GESTÃO DA SESSÃO</div><h2>Define os teus limites</h2><p>Estes valores são limites pessoais de risco, não recomendações de investimento.</p></div>
        <label>Capital disponível<div className="input-with-select"><input type="number" min="1" step="0.01" required value={balance} onChange={event => setBalance(event.target.value)}/><select value={currency} onChange={event => setCurrency(event.target.value as typeof currency)}><option value="AOA">Kz (AOA)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option></select></div></label>
        <div className="management-two"><label>Risco máximo por operação (%)<input type="number" min="0.1" max="5" step="0.1" required value={risk} onChange={event => setRisk(event.target.value)}/></label><label>Perda máxima diária (%)<input type="number" min="0.1" max="10" step="0.1" required value={dailyLoss} onChange={event => setDailyLoss(event.target.value)}/></label></div>
        <label>Número máximo de operações por dia<input type="number" min="1" max="50" step="1" required value={maxTrades} onChange={event => setMaxTrades(event.target.value)}/></label>
        <div className="risk-preview"><div><span>Limite por operação</span><strong>{money(perTrade)} {currency}</strong></div><div><span>Limite de perda diária</span><strong>{money(dailyLimit)} {currency}</strong></div><div><span>Risco acumulado se todas as operações atingirem o limite</span><strong>{Number(risk) * Number(maxTrades)}%</strong></div></div><p className="gate-note">A exposição máxima calculada para todas as operações deve caber dentro do limite de perda diária.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary-button" type="submit" disabled={busy || !(Number(balance) > 0) || !(Number(risk) > 0 && Number(risk) <= 5) || !(Number(dailyLoss) > 0 && Number(dailyLoss) <= 10) || !(Number(maxTrades) >= 1 && Number(maxTrades) <= 50) || Number(risk) * Number(maxTrades) > Number(dailyLoss)}>{busy ? "A guardar..." : "Guardar e abrir o gerenciamento"} <ArrowRight size={18}/></button>
      </form>
    </>}
    {stage === "saved" && plan && <>
      <div className="gate-result-icon passed"><ShieldCheck size={30}/></div><h2 className="gate-result-title">Gerenciamento desbloqueado</h2><p className="gate-copy">Os teus limites foram guardados. Usa-os como referência durante a sessão e não aumentes o risco para recuperar perdas.</p>
      <div className="saved-plan"><div><span>Capital definido</span><strong>{money(Number(plan.starting_balance))} {plan.currency}</strong></div><div><span>Risco por operação</span><strong>{plan.risk_per_trade_percent}% · {money(Number(plan.starting_balance) * Number(plan.risk_per_trade_percent) / 100)} {plan.currency}</strong></div><div><span>Perda máxima diária</span><strong>{plan.max_daily_loss_percent}% · {money(Number(plan.starting_balance) * Number(plan.max_daily_loss_percent) / 100)} {plan.currency}</strong></div><div><span>Máximo de operações</span><strong>{plan.max_trades_per_day}</strong></div></div>
      <p className="gate-note"><LockKeyhole size={14}/> Os resultados dos testes são válidos por 12 horas. Para uma nova sessão, volta a avaliar a tua prontidão.</p>
      <button className="primary-button" onClick={onRestart}>Concluir <CheckCircle2 size={17}/></button>
    </>}
    <div className="gate-footer"><ShieldCheck size={14}/> Os resultados ficam privados na tua conta.</div>
  </section>;
}
