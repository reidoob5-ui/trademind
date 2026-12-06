import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { Activity, ArrowRight, Brain, ChevronLeft, LogOut, ShieldCheck, Sparkles, TimerReset, History, UserRound } from "lucide-react";
import { DIMENSIONS } from "../shared/scoring";
import type { AssessmentAnswers, AssessmentResult, BlockerKey } from "../shared/types";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import TradingReadinessFlow from "./components/TradingReadinessFlow";

type HistoryItem = { id:string; score:number; status:string; created_at:string; explanation:string };
const initialAnswers = {} as Partial<AssessmentAnswers>;
const scaleLabels = ["Muito baixo","Baixo","Moderado","Bom","Muito bom"];

export default function App() {
  const [session,setSession] = useState<Session|null>(null);
  const [authReady,setAuthReady] = useState(false);
  const [authMode,setAuthMode] = useState<"login"|"signup"|"reset">("login");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [displayName,setDisplayName] = useState("");
  const [authBusy,setAuthBusy] = useState(false);
  const [authMessage,setAuthMessage] = useState("");
  const [authError,setAuthError] = useState("");
  const [answers,setAnswers] = useState<Partial<AssessmentAnswers>>(initialAnswers);
  const [blockers,setBlockers] = useState<BlockerKey[]>([]);
  const [result,setResult] = useState<AssessmentResult|null>(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [history,setHistory] = useState<HistoryItem[]>([]);
  const [historyError,setHistoryError] = useState("");
  const [recoveryMode,setRecoveryMode] = useState(false);
  const [newPassword,setNewPassword] = useState("");
  const [recoveryBusy,setRecoveryBusy] = useState(false);
  const [recoveryError,setRecoveryError] = useState("");
  const answeredCount = useMemo(()=>DIMENSIONS.filter(d=>typeof answers[d.key]==="number").length,[answers]);

  useEffect(()=>{
    if(!supabase){setAuthReady(true);return;}
    let mounted=true;
    supabase.auth.getSession().then(({data})=>{if(mounted){setSession(data.session);setAuthReady(true);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,nextSession)=>{
      if(mounted){setSession(nextSession);setAuthReady(true);if(event==="PASSWORD_RECOVERY")setRecoveryMode(true);}
    });
    return ()=>{mounted=false;subscription.unsubscribe();};
  },[]);

  useEffect(()=>{
    if(!supabase||!session?.user.id){setHistory([]);return;}
    let mounted=true;
    supabase.from("assessments").select("id,score,status,created_at,explanation")
      .order("created_at",{ascending:false}).limit(8)
      .then(({data,error:queryError})=>{
        if(!mounted)return;
        if(queryError)setHistoryError("Não foi possível carregar o histórico.");
        else {setHistory((data??[]) as HistoryItem[]);setHistoryError("");}
      });
    return ()=>{mounted=false;};
  },[session?.user.id]);

  async function submitAuth(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!supabase){setAuthError("Supabase não está configurado neste ambiente.");return;}
    setAuthBusy(true);setAuthError("");setAuthMessage("");
    try{
      if(authMode==="signup"){
        const {data,error:signUpError}=await supabase.auth.signUp({
          email,password,options:{data:{name:displayName.trim()},emailRedirectTo:window.location.origin}
        });
        if(signUpError)throw signUpError;
        if(data.session)setAuthMessage("Conta criada. Já podes começar a usar o TradeMind.");
        else setAuthMessage("Conta criada. Confirma o teu endereço de email através do link que enviámos antes de iniciares sessão.");
      }else if(authMode==="login"){
        const {error:loginError}=await supabase.auth.signInWithPassword({email,password});
        if(loginError)throw loginError;
      }else{
        const {error:resetError}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});
        if(resetError)throw resetError;
        setAuthMessage("Se existir uma conta para este email, receberás instruções para redefinir a palavra-passe.");
      }
    }catch(err){setAuthError(err instanceof Error?err.message:"Não foi possível concluir o pedido.");}
    finally{setAuthBusy(false);}
  }

  async function saveNewPassword(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!supabase)return;
    setRecoveryBusy(true);setRecoveryError("");
    const {error:updateError}=await supabase.auth.updateUser({password:newPassword});
    setRecoveryBusy(false);
    if(updateError)setRecoveryError(updateError.message);
    else {setRecoveryMode(false);setNewPassword("");setAuthMessage("Palavra-passe atualizada com sucesso.");}
  }

  async function signOut(){
    if(!supabase)return;
    const {error:signOutError}=await supabase.auth.signOut();
    if(signOutError)setError("Não foi possível terminar a sessão.");
    else {setResult(null);setAnswers(initialAnswers);setBlockers([]);}
  }

  async function evaluate(){
    if(answeredCount!==DIMENSIONS.length){setError("Responde a todas as dimensões antes de continuar.");return;}
    if(!session){setError("Inicia sessão para guardar a tua avaliação.");return;}
    setLoading(true);setError("");
    try{
      const response=await fetch("/api/assessment",{
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({answers:answers as AssessmentAnswers,blockers})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"Não foi possível guardar a avaliação.");
      setResult(data as AssessmentResult);
      const {data:latest}=await supabase!.from("assessments").select("id,score,status,created_at,explanation").order("created_at",{ascending:false}).limit(8);
      setHistory((latest??[]) as HistoryItem[]);
    }catch(err){setError(err instanceof Error?err.message:"Ocorreu um erro.");}
    finally{setLoading(false);}
  }

  function reset(){setResult(null);setAnswers(initialAnswers);setBlockers([]);setError("");}
  const statusLabel=(status:string)=>status==="favorable"?"Favorável":status==="conditional"?"Condicionada":status==="blocked"?"Bloqueada":"Desfavorável";

  if(!isSupabaseConfigured||!supabase){
    return <main className="shell"><nav className="topbar"><a className="brand" href="#"><span className="brand-mark"><Activity size={19}/></span>trade<span>mind</span></a></nav><section className="assessment-card"><h2>Configuração necessária</h2><p>O TradeMind ainda não recebeu as variáveis públicas do Supabase neste ambiente. Abre o Preview da branch configurada na Vercel.</p></section></main>;
  }

  if(!authReady)return <main className="shell"><nav className="topbar"><a className="brand" href="#"><span className="brand-mark"><Activity size={19}/></span>trade<span>mind</span></a></nav><section className="assessment-card">A preparar a tua sessão segura...</section></main>;

  if(!session){
    return <main className="shell">
      <nav className="topbar"><a className="brand" href="#"><span className="brand-mark"><Activity size={19}/></span>trade<span>mind</span></a><div className="top-status"><ShieldCheck size={14}/> ACESSO SEGURO</div></nav>
      <section className="hero"><div className="eyebrow"><Sparkles size={14}/> CLAREZA ANTES DE CADA TRADE</div><h1>A tua disciplina<br/><em>começa aqui.</em></h1><p className="hero-copy">Cria a tua conta para fazer check-ins, guardar avaliações e acompanhar a tua evolução.</p></section>
      <section className="assessment-card auth-card">
        <div className="section-kicker">{authMode==="signup"?"COMEÇAR AGORA":authMode==="reset"?"RECUPERAR ACESSO":"BEM-VINDO DE VOLTA"}</div>
        <h2>{authMode==="signup"?"Criar conta":authMode==="reset"?"Redefinir palavra-passe":"Iniciar sessão"}</h2>
        <form onSubmit={submitAuth} className="auth-form">
          {authMode==="signup"&&<label>Nome<input autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} required minLength={2} placeholder="O teu nome"/></label>}
          <label>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="nome@email.com"/></label>
          {authMode!=="reset"&&<label>Palavra-passe<input type="password" autoComplete={authMode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} placeholder="Mínimo de 8 caracteres"/></label>}
          {authError&&<p className="error" role="alert">{authError}</p>}
          {authMessage&&<p className="helper" role="status">{authMessage}</p>}
          <button className="primary-button" type="submit" disabled={authBusy}>{authBusy?"A processar...":authMode==="signup"?"Criar a minha conta":authMode==="reset"?"Enviar instruções":"Entrar"} <ArrowRight size={18}/></button>
        </form>
        <div className="auth-links">
          {authMode==="login"&&<><button type="button" onClick={()=>{setAuthMode("signup");setAuthError("");setAuthMessage("");}}>Criar conta</button><button type="button" onClick={()=>{setAuthMode("reset");setAuthError("");setAuthMessage("");}}>Esqueci-me da palavra-passe</button></>}
          {authMode!=="login"&&<button type="button" onClick={()=>{setAuthMode("login");setAuthError("");setAuthMessage("");}}>Voltar ao início de sessão</button>}
        </div>
        <p className="privacy-note">Os teus dados são privados e protegidos por políticas de acesso por utilizador.</p>
      </section>
      <footer><div className="footer-brand"><Brain size={16}/> TRADEMIND</div><span>Disciplina começa com consciência.</span></footer>
    </main>;
  }

  if(recoveryMode){
    return <main className="shell"><nav className="topbar"><a className="brand" href="#"><span className="brand-mark"><Activity size={19}/></span>trade<span>mind</span></a></nav><section className="assessment-card auth-card"><div className="section-kicker">SEGURANÇA DA CONTA</div><h2>Escolhe uma nova palavra-passe</h2><form className="auth-form" onSubmit={saveNewPassword}><label>Nova palavra-passe<input type="password" minLength={8} autoComplete="new-password" required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Mínimo de 8 caracteres"/></label>{recoveryError&&<p className="error">{recoveryError}</p>}<button className="primary-button" disabled={recoveryBusy}>{recoveryBusy?"A atualizar...":"Guardar nova palavra-passe"} <ArrowRight size={18}/></button></form></section></main>;
  }

  if(result && result.status !== "blocked" && result.score >= 65){
    return <main className="shell">
      <nav className="topbar"><a className="brand" href="#"><span className="brand-mark"><Activity size={19}/></span>trade<span>mind</span></a><div className="top-status"><UserRound size={14}/> {session.user.email}</div><button className="back-button" onClick={signOut}><LogOut size={15}/> Sair</button></nav>
      <section className="hero"><div className="eyebrow"><Sparkles size={14}/> CLAREZA ANTES DE CADA TRADE</div><h1>A tua prontidão<br/><em>é o primeiro limite.</em></h1><p className="hero-copy">Conclui os dois testes independentes para desbloquear a gestão da tua sessão.</p></section>
      <TradingReadinessFlow accessToken={session.access_token} onRestart={reset}/>
      <footer><div className="footer-brand"><Brain size={16}/> TRADEMIND</div><span>Disciplina começa com consciência.</span><span className="connection">Conta protegida</span></footer>
    </main>;
  }

  return <main className="shell">
    <nav className="topbar"><a className="brand" href="#"><span className="brand-mark"><Activity size={19}/></span>trade<span>mind</span></a><div className="top-status"><UserRound size={14}/> {session.user.email}</div><button className="back-button" onClick={signOut}><LogOut size={15}/> Sair</button></nav>
    <section className="hero"><div className="eyebrow"><Sparkles size={14}/> CLAREZA ANTES DE CADA TRADE</div><h1>O teu melhor trade<br/><em>começa antes do gráfico.</em></h1><p className="hero-copy">Avalia o teu estado emocional, físico e mental antes de tomar decisões no mercado.</p><div className="hero-meta"><span><ShieldCheck size={15}/> Sem sinais de compra ou venda</span><span><TimerReset size={15}/> Avaliação de 2 minutos</span></div></section>
    {!result?<section className="assessment-card"><div className="card-heading"><div><div className="section-kicker">CHECK-IN PRÉ-SESSÃO</div><h2>Como estás hoje?</h2></div><div className="progress-count">{answeredCount}<span> / 7</span></div></div><div className="progress-track"><div style={{width:`${answeredCount/7*100}%`}}/></div><p className="helper">Sê honesto contigo. Não existem respostas certas ou erradas.</p>
      <div className="question-list">{DIMENSIONS.map((d,i)=><div className="question" key={d.key}><div className="question-top"><span className="question-number">0{i+1}</span><div><h3>{d.question}</h3><small>{d.label} · peso {Math.round(d.weight*100)}%</small></div></div><div className="scale">{scaleLabels.map((label,value)=><button type="button" key={value} aria-pressed={answers[d.key]===value} className={answers[d.key]===value?"scale-option selected":"scale-option"} onClick={()=>setAnswers(c=>({...c,[d.key]:value}))}><b>{value+1}</b><span>{label}</span></button>)}</div></div>)}</div>
      <div className="safety-box"><div className="safety-title"><ShieldCheck size={17}/> Antes de continuar</div><p>Alguma destas situações aplica-se a ti agora? Marca apenas se for verdadeira.</p>{([["impaired_by_substance","Estou sob efeito de álcool ou outra substância."],["dangerous_sleepiness","Estou com sono ou fadiga que afeta a minha atenção."],["revenge_trading","Sinto uma vontade intensa de recuperar perdas imediatamente."],["unable_to_focus","Neste momento não consigo manter a concentração."]] as [BlockerKey,string][]).map(([key,label])=><label className="check-row" key={key}><input type="checkbox" checked={blockers.includes(key)} onChange={e=>setBlockers(c=>e.target.checked?[...c,key]:c.filter(x=>x!==key))}/><span>{label}</span></label>)}</div>
      {error&&<p className="error" role="alert">{error}</p>}<button className="primary-button" onClick={evaluate} disabled={loading||answeredCount!==7}>{loading?"A guardar avaliação...":"Avaliar e guardar" } <ArrowRight size={18}/></button><p className="privacy-note">A avaliação é guardada de forma privada na tua conta.</p>
    </section>:<section className="result-card"><button className="back-button" onClick={reset}><ChevronLeft size={16}/> Nova avaliação</button><div className={`result-orb ${result.status}`}><span>{result.score}</span><small>/100</small></div><div className="result-kicker">RESULTADO DA TUA AVALIAÇÃO</div><h2>{result.label}</h2><p className="result-explanation">{result.explanation}</p><div className="dimension-results">{DIMENSIONS.map(d=><div className="dimension-row" key={d.key}><span>{d.label}</span><div className="mini-track"><i style={{width:`${result.dimensions[d.key]}%`}}/></div><b>{result.dimensions[d.key]}</b></div>)}</div>{result.blockers.length>0&&<div className="blocker-alert"><ShieldCheck size={18}/><span>Um alerta de segurança prevaleceu sobre a pontuação.</span></div>}<div className="disclaimer">Esta avaliação é uma ferramenta de autorreflexão, não um diagnóstico nem uma garantia de desempenho. A prontidão pessoal não indica se o mercado está favorável.</div><button className="primary-button" onClick={reset}>Nova avaliação <ArrowRight size={18}/></button></section>}
    <section className="assessment-card history-card"><div className="card-heading"><div><div className="section-kicker">A TUA EVOLUÇÃO</div><h2><History size={19}/> Histórico recente</h2></div></div>{historyError&&<p className="error">{historyError}</p>}{history.length===0?<p className="helper">Ainda não tens avaliações guardadas. O teu histórico aparecerá aqui depois do primeiro check-in.</p>:<div className="history-list">{history.map(item=><div className="history-item" key={item.id}><div><strong>{statusLabel(item.status)}</strong><small>{new Date(item.created_at).toLocaleString()}</small></div><b>{item.score}<small>/100</small></b></div>)}</div>}</section>
    <footer><div className="footer-brand"><Brain size={16}/> TRADEMIND</div><span>Disciplina começa com consciência.</span><span className="connection">Conta protegida</span></footer>
  </main>;
}
