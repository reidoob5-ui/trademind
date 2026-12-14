import { Check, Clock } from "lucide-react";
import { PLANS, type PlanId } from "../shared/plans";
import "./pricing.css";
import { useI18n } from "./i18n";

export default function Pricing({ onChoose }: { onChoose?: (plan: PlanId) => void }) {
  const { t } = useI18n();
  return (
    <section className="pricing" id="planos" aria-labelledby="pricing-title">
      <div className="pricing-head">
        <div className="section-kicker">{t("pricing.plans")}</div>
        <h2 id="pricing-title">{t("pricing.title")}</h2>
        <p>{t("pricing.copy")}</p>
      </div>

      <div className="pricing-grid">
        {PLANS.map((plan) => (
          <article key={plan.id} className={plan.highlighted ? "plan-card highlighted" : "plan-card"}>
            {plan.highlighted && <span className="plan-badge">{t("pricing.recommended")}</span>}
            <h3>{t(`plan.${plan.id}`)}</h3>
            <p className="plan-tagline">{t(`plan.${plan.id}.tagline`)}</p>
            <div className="plan-price">
              <span className="plan-currency">$</span>
              <b>{plan.priceUsd}</b>
              <span className="plan-period">{t("common.month")}</span>
            </div>
            {plan.inherits && <p className="plan-inherits">{t(`plan.${plan.id}.inherits`)}</p>}
            <ul className="plan-features">
              {plan.features.map((feature) => (
                <li key={feature.text} className={feature.status === "planned" ? "planned" : undefined}>
                  {feature.status === "available" ? <Check size={15} aria-hidden="true" /> : <Clock size={15} aria-hidden="true" />}
                  <span>
                    {feature.text}
                    {feature.status === "planned" && <em> · {t("pricing.soon")}</em>}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="plan-button" disabled={!onChoose} onClick={() => onChoose?.(plan.id)}>
              {onChoose ? t("pricing.choose", { plan: t(`plan.${plan.id}`) }) : t("pricing.subscriptionSoon")}
            </button>
          </article>
        ))}
      </div>

      <p className="pricing-note">
        {t("pricing.note")} {t("pricing.development")} {t("pricing.disclaimer")}
      </p>
    </section>
  );
}
