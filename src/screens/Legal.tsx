import Brand from "../Brand";
import { t } from "../i18n";
import { LEGAL_VERSION, legalDoc, type Contact, type LegalId } from "../../shared/legal";

export type LegalPage = "terms" | "privacy";
const ID: Record<LegalPage, LegalId> = { terms: "termos", privacy: "privacidade" };
const HASH: Record<LegalPage, string> = { terms: "#/termos", privacy: "#/privacidade" };

const env = import.meta.env as Record<string, string | undefined>;
/** Quem é o responsável e o contacto: definir na Vercel VITE_LEGAL_NAME e VITE_CONTACT_EMAIL (não ficam no GitHub). */
export const CONTACT: Contact = { name: (env.VITE_LEGAL_NAME ?? "").trim(), email: (env.VITE_CONTACT_EMAIL ?? "").trim() };

/** Os dois documentos também abrem por endereço (#/termos, #/privacidade), para se ligarem de qualquer sítio: registo, pagamentos, lojas. */
export const legalFromHash = (hash: string = window.location.hash): LegalPage | null => (hash === HASH.terms ? "terms" : hash === HASH.privacy ? "privacy" : null);

/** Abre noutro separador, para quem está a meio de uma sessão ou de um pagamento não perder o ecrã. */
export function LegalLinks() {
  return (
    <nav className="legal-links" aria-label={t("Informação legal")}>
      <a href={HASH.privacy} target="_blank" rel="noopener noreferrer">{t("Política de Privacidade")}</a>
      <a href={HASH.terms} target="_blank" rel="noopener noreferrer">{t("Termos de Uso")}</a>
    </nav>
  );
}

export default function Legal({ page, onBack }: { page: LegalPage; onBack: () => void }) {
  const doc = legalDoc(ID[page], CONTACT);
  const missing = !CONTACT.email;
  const go = (to: LegalPage) => { window.location.hash = HASH[to].slice(1); };
  return (
    <main className="shell legal-page">
      <nav className="topbar">
        <Brand />
        <button type="button" className="nav-button" onClick={onBack}>{t("Voltar")}</button>
      </nav>
      <div className="tabs" role="tablist" aria-label={t("Documentos legais")}>
        <button type="button" role="tab" aria-selected={page === "privacy"} aria-current={page === "privacy"} onClick={() => go("privacy")}>{t("Privacidade")}</button>
        <button type="button" role="tab" aria-selected={page === "terms"} aria-current={page === "terms"} onClick={() => go("terms")}>{t("Termos de Uso")}</button>
      </div>
      <section className="panel legal">
        <div className="section-kicker">{page === "privacy" ? t("PRIVACIDADE") : t("TERMOS")} · {LEGAL_VERSION}</div>
        <h1>{doc.title}</h1>
        <p className="small">{doc.intro}</p>
        {missing && !import.meta.env.PROD && <p className="notice" role="status">{t("Só vês isto em desenvolvimento: define VITE_CONTACT_EMAIL (e VITE_LEGAL_NAME) para o contacto aparecer.")}</p>}
        {doc.sections.map((s) => (
          <div key={s.title}>
            <h3>{s.title}</h3>
            {s.paras?.map((p) => <p key={p}>{p}</p>)}
            {s.items && <ul>{s.items.map((i) => <li key={i}>{i}</li>)}</ul>}
            {s.after?.map((p) => <p key={p}>{p}</p>)}
          </div>
        ))}
        <p className="fineprint">{t("Este texto descreve o que a app faz hoje. Não é aconselhamento jurídico.")}</p>
      </section>
    </main>
  );
}
