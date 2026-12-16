import { Component, type ReactNode } from "react";
import { t } from "./i18n";

/** Se algo rebentar no ecrã, o trader vê uma mensagem e um botão em vez de uma página em branco. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("trademind-ui", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="shell">
        <section className="panel" role="alert">
          <h2>{t("Algo correu mal")}</h2>
          <p className="lead">{t("Não foi culpa tua. Normalmente os teus dados continuam guardados neste aparelho. Recarrega a página para continuar.")}</p>
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>{t("Recarregar")}</button>
        </section>
      </main>
    );
  }
}
