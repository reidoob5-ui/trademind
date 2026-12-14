import { t } from "../i18n";
import LangPicker from "../i18n/LangPicker";
import { Brain } from "lucide-react";
import Brand from "../Brand";
import Pricing from "../Pricing";
import type { PlanId } from "../../shared/plans";
import type { LegalPage } from "./Legal";

const STEPS = [
  ["1. Conta-me como operas", "A falar ou a tocar. Eu organizo o teu plano e a tua gestão."],
  ["2. Conversa antes de operar", "Vou atrás da pressão que às vezes nem tu notas."],
  ["3. Toca win ou loss", "Calculo a próxima, pergunto como estás e mostro os teus padrões."],
];

export default function Landing({ onSignup, onLogin, onLegal }: { onSignup: (plan: PlanId) => void; onLogin: () => void; onLegal: (page: LegalPage) => void }) {
  return (
    <main className="shell">
      <nav className="topbar">
        <Brand />
        <span className="topbar-end"><LangPicker /><button type="button" className="nav-button" onClick={onLogin}>{t("Entrar")}</button></span>
      </nav>
      <section className="hero">
        <h1>{t("O teu melhor trade")}<br /><em>{t("começa antes do gráfico.")}</em></h1>
        <p className="hero-copy">{t("O parceiro de disciplina do trader: ajuda-te a saber quando operar, quanto arriscar e quando parar.")}</p>
        <div className="hero-actions">
          <button type="button" className="primary-button" onClick={() => document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" })}>{t("Criar conta: escolher plano")}</button>
        </div>
      </section>
      <div className="steps">
        {STEPS.map(([title, text]) => <div className="deeper" key={title}><h3>{t(title)}</h3><p className="small">{t(text)}</p></div>)}
      </div>
      <Pricing onChoose={onSignup} />
      <footer>
        <div className="footer-brand"><Brain size={16} /> TRADEMIND</div>
        <span>{t("Não é broker, não dá sinais e não promete lucro.")}</span>
        <span><button type="button" className="inline-link" onClick={() => onLegal("terms")}>{t("Termos de uso")}</button> · <button type="button" className="inline-link" onClick={() => onLegal("privacy")}>{t("Privacidade")}</button></span>
      </footer>
    </main>
  );
}
