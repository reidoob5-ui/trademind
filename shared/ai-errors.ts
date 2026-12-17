import { t } from "./t.js";
/** Traduz erros conhecidos do AI Gateway sem expor detalhes internos ao trader. */
export function aiFailureMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (message.includes("gateway:402:budget_exceeded")) {
    return t("O limite de gastos definido para a IA foi atingido. O administrador pode rever o budget na Vercel. Continuamos pelo modo guiado.");
  }
  if (message.includes("gateway:402:insufficient_funds")) {
    return t("Os créditos da IA estão esgotados. O administrador precisa de adicionar créditos ao AI Gateway na Vercel. Podemos continuar pelo modo guiado.");
  }
  if (message.includes("gateway:403:customer_verification_required")) {
    return t("A Vercel precisa de validar um método de pagamento para ativar os créditos do AI Gateway. Depois da validação, tenta novamente. Podemos continuar pelo modo guiado.");
  }
  if (message.includes("gateway:429:rate_limited") || message.includes("gateway:429:quota")) {
    return t("A IA atingiu o limite de utilização por agora. Vamos continuar pelo modo guiado e tentar novamente mais tarde.");
  }
  if (message.includes("gateway:401:auth")) {
    return t("A sessão ou a autenticação do serviço de IA expirou. Volta a entrar na tua conta e tenta novamente.");
  }
  return t("A IA ficou indisponível no momento. Continuo contigo, passo a passo.");
}
