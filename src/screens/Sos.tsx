import { useEffect, useState } from "react";
import { speak } from "../voice";

/** Um minuto para o corpo baixar: inspirar 4s, soltar 6s. */
export default function Sos({ letter, onClose, onStop }: { letter: string; onClose: () => void; onStop?: () => void }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const inhale = t % 10 < 4;
  useEffect(() => {
    speak(inhale ? "Inspira" : "Solta devagar");
  }, [inhale]);
  return (
    <div className="sos" role="dialog" aria-label="Pausa guiada">
      <div className={inhale ? "orb in" : "orb"} />
      <h2>{inhale ? "Inspira..." : "Solta devagar..."}</h2>
      <p className="lead">{t < 60 ? "Estou contigo. Não decides nada agora." : "Já respiraste um minuto. O que te protege agora é parar."}</p>
      {letter && <div className="letter"><div className="section-kicker">TU, NUM DIA CALMO, ESCREVESTE:</div><p>{letter}</p></div>}
      {onStop && <button type="button" className="primary-button" onClick={onStop}>Fechar a sessão por hoje</button>}
      <button type="button" className="link-button" onClick={onClose}>Voltar</button>
    </div>
  );
}
