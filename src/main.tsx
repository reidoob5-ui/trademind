import React from "react";
import ReactDOM from "react-dom/client";
import ErrorBoundary from "./ErrorBoundary";
import Root from "./Root";
import "./styles.css";
import "./soft.css";
import { initLang } from "./i18n";

void initLang().then(() => ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><ErrorBoundary><Root /></ErrorBoundary></React.StrictMode>));

// Só em produção: a app abre mesmo sem rede com a última versão carregada.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => undefined));
}
