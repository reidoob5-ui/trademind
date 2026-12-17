import { useEffect, useState } from "react";
import { speak } from "../voice";
import { t } from "../i18n";

/** Um minuto para o corpo baixar: inspirar 4s, soltar 6s. */
export default function Sos({ letter, onClose, onStop }: { letter: string; onClose: () => void; onStop?: () => void }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const inhale = secs % 10 < 4;
  useEffect(() => {
    speak(inhale ? t("Inspira") : t("Solta devagar"));
  }, [inhale]);
  return (
    <div className="sos" role="dialog" aria-label={t("Pausa guiada")}>
      <div className={inhale ? "orb in" : "orb"} />
      <h2>{inhale ? t("Inspira...") : t("Solta devagar...")}</h2>
      <p className="lead">{secs < 60 ? t("Estou contigo. Não decides nada agora.") : t("Já respiraste um minuto. O que te protege agora é parar.")}</p>
      {letter && <div className="letter"><div className="section-kicker">{t("TU, NUM DIA CALMO, ESCREVESTE:")}</div><p>{letter}</p></div>}
      {onStop && <button type="button" className="primary-button" onClick={onStop}>{t("Fechar a sessão por hoje")}</button>}
      <button type="button" className="link-button" onClick={onClose}>{t("Voltar")}</button>
    </div>
  );
}
