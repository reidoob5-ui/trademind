import { t } from "./i18n";
import { Check, Clock } from "lucide-react";
import { PLANS, type PlanId } from "../shared/plans";
import "./pricing.css";

export default function Pricing({ onChoose }: { onChoose?: (plan: PlanId) => void }) {
  return (
    <section className="pricing" id="planos" aria-labelledby="pricing-title">
      <div className="pricing-head">
        <div className="section-kicker">{t("PLANOS")}</div>
        <h2 id="pricing-title">{t("Disciplina ao teu ritmo")}</h2>
        <p>{t("Escolhe o nível de acompanhamento que faz sentido para ti. Preços mensais em dólares (USD).")}</p>
      </div>

      <div className="pricing-grid">
        {PLANS.map((plan) => (
          <article key={plan.id} className={plan.highlighted ? "plan-card highlighted" : "plan-card"}>
            {plan.highlighted && <span className="plan-badge">{t("Recomendado")}</span>}
            <h3>{t(plan.name)}</h3>
            <p className="plan-tagline">{t(plan.tagline)}</p>
            <div className="plan-price">
              <span className="plan-currency">$</span>
              <b>{plan.priceUsd}</b>
              <span className="plan-period">{t("/mês")}</span>
            </div>
            {plan.inherits && <p className="plan-inherits">{t(plan.inherits)}</p>}
            <ul className="plan-features">
              {plan.features.map((feature) => (
                <li key={feature.text} className={feature.status === "planned" ? "planned" : undefined}>
                  {feature.status === "available" ? <Check size={15} aria-hidden="true" /> : <Clock size={15} aria-hidden="true" />}
                  <span>
                    {t(feature.text)}
                    {feature.status === "planned" && <em> · {t("Em breve")}</em>}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="plan-button" disabled={!onChoose} onClick={() => onChoose?.(plan.id)}>
              {onChoose ? t("Escolher {plan}", { plan: t(plan.name) }) : t("Subscrição em breve")}
            </button>
          </article>
        ))}
      </div>

      <p className="pricing-note">
        {t("As subscrições ainda não estão abertas: escolher um plano agora não cobra nada. As funcionalidades marcadas «Em breve» estão em desenvolvimento. O TradeMind não é broker, não fornece sinais de compra ou venda e não promete rentabilidade.")}
      </p>
    </section>
  );
}
