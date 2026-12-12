import { PLANS, type PlanId } from "../shared/plans";
import type { Access } from "../shared/access";

const name = (id: PlanId) => PLANS.find((p) => p.id === id)?.name ?? id;

/** Painel de funcionalidade que o plano atual não inclui. O SOS e os alertas de segurança nunca ficam aqui atrás. */
export default function Locked({ need, access, onPlans }: { need: PlanId; access: Access; onPlans: () => void }) {
  return (
    <section className="panel">
      <div className="section-kicker">{access.state === "expired" ? "O TEU TESTE ACABOU" : "FORA DO TEU PLANO"}</div>
      <h2>{access.state === "expired" ? "Escolhe um plano para continuar" : `Isto está no plano ${name(need)}`}</h2>
      <p className="lead">
        {access.state === "expired"
          ? "Os 7 dias de teste acabaram. O teu plano e o teu diário continuam guardados; ativa um plano para voltares a usar a app."
          : access.state === "trial"
            ? "No teste grátis tens tudo do Básico. Passa para um plano pago para desbloqueares esta parte."
            : `O teu plano atual é o ${access.tier ? name(access.tier) : "—"}. Passa para o ${name(need)} para usar esta parte.`}
      </p>
      <button type="button" className="primary-button" onClick={onPlans}>Ver planos</button>
      <p className="fineprint">Os alertas de segurança e o botão SOS ficam sempre abertos, em qualquer plano.</p>
    </section>
  );
}
