import { PLANS, type PlanId } from "../shared/plans";
import type { Access } from "../shared/access";
import { t } from "./i18n";

const name = (id: PlanId) => PLANS.find((p) => p.id === id)?.name ?? id;

/** Painel de funcionalidade que o plano atual não inclui. O SOS e os alertas de segurança nunca ficam aqui atrás. */
export default function Locked({ need, access, onPlans }: { need: PlanId; access: Access; onPlans: () => void }) {
  return (
    <section className="panel">
      <div className="section-kicker">{access.state === "expired" ? t("SEM PLANO ATIVO") : t("FORA DO TEU PLANO")}</div>
      <h2>{access.state === "expired" ? t("Escolhe um plano para continuar") : t("Isto está no plano {plan}", { plan: name(need) })}</h2>
      <p className="lead">
        {access.state === "expired"
          ? t("O teu plano acabou ou ainda não tens um. O teu plano de trading e o teu diário continuam guardados; ativa um plano para voltares a usar a app.")
          : t("O teu plano atual é o {current}. Passa para o {plan} para usar esta parte.", { current: access.tier ? name(access.tier) : "—", plan: name(need) })}
      </p>
      <button type="button" className="primary-button" onClick={onPlans}>{t("Ver planos")}</button>
      <p className="fineprint">{t("Os alertas de segurança e o botão SOS ficam sempre abertos, em qualquer plano.")}</p>
    </section>
  );
}
