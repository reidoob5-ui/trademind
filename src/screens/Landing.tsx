import { Brain } from "lucide-react";
import Brand from "../Brand";
import Pricing from "../Pricing";

const STEPS = [
  ["1. Define o teu plano", "Estratégia, regras do setup, gerenciamento e stop do dia."],
  ["2. Faz o check-in", "Perguntas que vão atrás da pressão que às vezes nem tu notas."],
  ["3. Opera com travão", "A app calcula cada entrada e fecha quando bates o stop."],
];

export default function Landing({ onSignup, onLogin }: { onSignup: () => void; onLogin: () => void }) {
  return (
    <main className="shell">
      <nav className="topbar">
        <Brand />
        <button type="button" className="nav-button" onClick={onLogin}>Entrar</button>
      </nav>
      <section className="hero">
        <h1>O teu melhor trade<br /><em>começa antes do gráfico.</em></h1>
        <p className="hero-copy">O parceiro de disciplina do trader: ajuda-te a saber quando operar, quanto arriscar e quando parar.</p>
        <div className="hero-actions">
          <button type="button" className="primary-button" onClick={onSignup}>Criar conta</button>
          <a className="nav-button" href="#planos">Ver os planos</a>
        </div>
      </section>
      <div className="steps">
        {STEPS.map(([title, text]) => <div className="deeper" key={title}><h3>{title}</h3><p className="small">{text}</p></div>)}
      </div>
      <Pricing onChoose={onSignup} />
      <footer>
        <div className="footer-brand"><Brain size={16} /> TRADEMIND</div>
        <span>Não é broker, não dá sinais e não promete lucro.</span>
      </footer>
    </main>
  );
}
