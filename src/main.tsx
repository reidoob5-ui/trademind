import React from "react";
import ReactDOM from "react-dom/client";
import ErrorBoundary from "./ErrorBoundary";
import Root from "./Root";
import { I18nProvider } from "./i18n";
import "./styles.css";
import "./soft.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><I18nProvider><ErrorBoundary><Root /></ErrorBoundary></I18nProvider></React.StrictMode>,
);

// Só em produção: a app abre mesmo sem rede com a última versão carregada.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => undefined));
}
