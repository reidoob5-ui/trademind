import { Brain } from "lucide-react";
import Brand from "../Brand";
import Pricing from "../Pricing";
import type { PlanId } from "../../shared/plans";
import type { LegalPage } from "./Legal";
import { LanguageSelect, useI18n } from "../i18n";

export default function Landing({ onSignup, onLogin, onLegal }: { onSignup: (plan: PlanId) => void; onLogin: () => void; onLegal: (page: LegalPage) => void }) {
  const { t } = useI18n();
  return (
    <main className="shell">
      <nav className="topbar">
        <Brand />
        <LanguageSelect />
        <button type="button" className="nav-button" onClick={onLogin}>{t("landing.enter")}</button>
      </nav>
      <section className="hero">
        <h1>{t("landing.titleBefore")}<br /><em>{t("landing.titleEmphasis")}</em></h1>
        <p className="hero-copy">{t("landing.copy")}</p>
        <div className="hero-actions">
          <button type="button" className="primary-button" onClick={() => document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" })}>{t("landing.create")}</button>
        </div>
      </section>
      <div className="steps">
        {[["step1Title", "step1Text"], ["step2Title", "step2Text"], ["step3Title", "step3Text"]].map(([title, text]) => <div className="deeper" key={title}><h3>{t(`landing.${title}`)}</h3><p className="small">{t(`landing.${text}`)}</p></div>)}
      </div>
      <Pricing onChoose={onSignup} />
      <footer>
        <div className="footer-brand"><Brain size={16} /> TRADEMIND</div>
        <span>{t("landing.disclaimer")}</span>
        <span><button type="button" className="inline-link" onClick={() => onLegal("terms")}>{t("landing.terms")}</button> · <button type="button" className="inline-link" onClick={() => onLegal("privacy")}>{t("landing.privacy")}</button></span>
      </footer>
    </main>
  );
}
