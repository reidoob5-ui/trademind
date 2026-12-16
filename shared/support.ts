import { t } from "./t.js";

interface SupportNavigator {
  share?: (data: { title?: string; text?: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
}

function getSupportNavigator(): SupportNavigator | undefined {
  const runtime = globalThis as typeof globalThis & { navigator?: SupportNavigator };
  return runtime.navigator;
}

export function supportMessage(name: string): string {
  const recipient = name.trim();
  return recipient
    ? t("Olá {name}, parei a sessão de trading como tinha combinado e preciso conversar. Podes falar comigo?", { name: recipient })
    : t("Parei a sessão de trading como tinha combinado e preciso conversar. Podes falar comigo?");
}

export type SupportShareResult = "shared" | "copied" | "cancelled";

/** Só partilha depois de uma ação explícita do trader; nunca envia mensagens em segundo plano. */
export async function shareSupportMessage(name: string): Promise<SupportShareResult> {
  const text = supportMessage(name);
  const browser = getSupportNavigator();
  if (typeof browser?.share === "function") {
    try {
      await browser.share({ title: t("Pedido de apoio — TradeMind"), text });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
      if (typeof browser.clipboard?.writeText === "function") {
        await browser.clipboard.writeText(text);
        return "copied";
      }
      throw error;
    }
  }
  if (typeof browser?.clipboard?.writeText === "function") {
    await browser.clipboard.writeText(text);
    return "copied";
  }
  throw new Error(t("Este aparelho não permite partilhar nem copiar a mensagem."));
}
