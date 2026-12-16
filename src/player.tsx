import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, X } from "lucide-react";
import { t } from "./i18n";
import { canListen, canSpeak, listen, speak, stopSpeaking } from "./voice";

type Mode = "idle" | "one";

/** Leitor de uma mensagem do companheiro de cada vez, sempre por toque (nunca automático). */
export function usePlayer(texts: string[]) {
  const [index, setIndex] = useState(-1);
  const [mode, setMode] = useState<Mode>("idle");
  const token = useRef(0);
  const list = useRef(texts);
  list.current = texts;

  const finish = () => { setIndex(-1); setMode("idle"); };
  const stop = () => { token.current++; stopSpeaking(); finish(); };
  const run = (i: number) => {
    const mine = ++token.current;
    setIndex(i);
    setMode("one");
    speak(list.current[i], () => { if (token.current === mine) finish(); });
  };
  useEffect(() => () => { token.current++; stopSpeaking(); }, []);

  return { index, mode, playOne: (i: number) => (mode === "one" && index === i ? stop() : run(i)), stop };
}

export function MessageAudio({ active, onClick }: { active: boolean; onClick: () => void }) {
  if (!canSpeak) return null;
  return (
    <button type="button" className={active ? "message-audio active" : "message-audio"} onClick={onClick} aria-pressed={active} aria-label={active ? t("Parar esta mensagem") : t("Ouvir esta mensagem")} title={active ? t("Parar") : t("Ouvir")}>
      {active ? <Square size={14} /> : <Volume2 size={16} strokeWidth={1.8} />}
    </button>
  );
}

const FATAL = ["not-allowed", "service-not-allowed", "audio-capture"];
export const canTalk = canListen && canSpeak;

/** Modo conversa por voz: a app lê cada pergunta, abre o microfone e ouve a resposta, sem escrever nem tocar. */
export function useVoiceMode({ active, texts, ready, onHeard, onExit }: { active: boolean; texts: string[]; ready: boolean; onHeard: (text: string) => void; onExit: () => void }) {
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const list = useRef(texts);
  list.current = texts;
  const spoken = useRef(0);
  const reading = useRef(false);
  const token = useRef(0);
  const recorder = useRef<(() => void) | null>(null);
  const heard = useRef(onHeard);
  heard.current = onHeard;
  const exit = useRef(onExit);
  exit.current = onExit;

  const next = () => {
    const mine = token.current;
    if (spoken.current >= list.current.length) { reading.current = false; setSpeaking(false); return; }
    reading.current = true;
    setSpeaking(true);
    speak(list.current[spoken.current++], () => { if (token.current === mine) next(); });
  };

  useEffect(() => {
    if (!active) return;
    spoken.current = Math.max(0, list.current.length - 1);
    reading.current = false;
    next();
    return () => {
      token.current++;
      stopSpeaking();
      recorder.current?.();
      reading.current = false;
      setSpeaking(false);
      setListening(false);
    };
  }, [active]);

  useEffect(() => {
    if (!active || reading.current || spoken.current >= texts.length) return;
    recorder.current?.();
    next();
  }, [active, texts.length]);

  useEffect(() => {
    if (!active || !ready || speaking || listening) return;
    const timer = setTimeout(() => {
      setListening(true);
      recorder.current = listen((text) => heard.current(text), (error) => {
        recorder.current = null;
        setListening(false);
        if (error && FATAL.includes(error)) exit.current();
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [active, ready, speaking, listening]);

  return { speaking, listening, status: speaking ? t("A falar...") : listening ? t("A ouvir...") : ready ? t("A preparar o microfone...") : t("A pensar...") };
}

export function VoiceStage({ status, listening, onExit }: { status: string; listening: boolean; onExit: () => void }) {
  return (
    <div className="voice-stage">
      <div className={listening ? "voice-orb listening" : "voice-orb"} aria-hidden="true"><Mic size={30} strokeWidth={1.7} /></div>
      <p className="voice-status" aria-live="polite">{status}</p>
      <button type="button" className="voice-exit" onClick={onExit} aria-label={t("Terminar a conversa por voz")}><X size={18} /><span>{t("Terminar")}</span></button>
    </div>
  );
}

export function VoiceStart({ onStart }: { onStart: () => void }) {
  if (!canTalk) return null;
  return <button type="button" className="voice-start" onClick={onStart}><Mic size={16} /><span>{t("Falar")}</span></button>;
}
