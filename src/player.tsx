import { useEffect, useRef, useState } from "react";
import { Mic, Pause, Play, Square, Volume2, X } from "lucide-react";
import { canListen, canSpeak, listen, speak, stopSpeaking } from "./voice";

type Mode = "idle" | "all" | "one" | "paused";

/** Leitor das mensagens do companheiro: uma a uma ou a conversa toda, sempre por toque (nunca automático). */
export function usePlayer(texts: string[]) {
  const [index, setIndex] = useState(-1);
  const [mode, setMode] = useState<Mode>("idle");
  const token = useRef(0);
  const list = useRef(texts);
  list.current = texts;

  const finish = () => { setIndex(-1); setMode("idle"); };
  const run = (i: number, chain: boolean) => {
    const mine = ++token.current;
    if (i >= list.current.length) return finish();
    setIndex(i);
    setMode(chain ? "all" : "one");
    speak(list.current[i], () => {
      if (token.current !== mine) return;
      if (chain) run(i + 1, true);
      else finish();
    });
  };
  const stop = () => { token.current++; stopSpeaking(); finish(); };
  useEffect(() => () => { token.current++; stopSpeaking(); }, []);

  return {
    index,
    mode,
    playAll: () => run(Math.max(0, index), true),
    pause: () => { token.current++; stopSpeaking(); setMode("paused"); },
    resume: () => run(Math.max(0, index), true),
    playOne: (i: number) => (mode === "one" && index === i ? stop() : run(i, false)),
    stop,
  };
}

export function PlayerBar({ player, empty }: { player: ReturnType<typeof usePlayer>; empty: boolean }) {
  if (!canSpeak) return null;
  const { mode } = player;
  return (
    <div className="player" role="group" aria-label="Leitor da conversa">
      {mode === "all" ? (
        <button type="button" onClick={player.pause}><Pause size={16} /><span>Pausar</span></button>
      ) : (
        <button type="button" disabled={empty} onClick={mode === "paused" ? player.resume : player.playAll}><Play size={16} /><span>{mode === "paused" ? "Continuar" : "Ouvir a conversa"}</span></button>
      )}
      {mode !== "idle" && <button type="button" onClick={player.stop} aria-label="Parar leitura"><Square size={15} /></button>}
    </div>
  );
}

export function MessageAudio({ active, onClick }: { active: boolean; onClick: () => void }) {
  if (!canSpeak) return null;
  return (
    <button type="button" className={active ? "message-audio active" : "message-audio"} onClick={onClick} aria-pressed={active} aria-label={active ? "Parar esta mensagem" : "Ouvir esta mensagem"} title={active ? "Parar" : "Ouvir"}>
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

  return { speaking, listening, status: speaking ? "A falar..." : listening ? "A ouvir..." : ready ? "A preparar o microfone..." : "A pensar..." };
}

export function VoiceStage({ status, listening, onExit }: { status: string; listening: boolean; onExit: () => void }) {
  return (
    <div className="voice-stage">
      <div className={listening ? "voice-orb listening" : "voice-orb"} aria-hidden="true"><Mic size={30} strokeWidth={1.7} /></div>
      <p className="voice-status" aria-live="polite">{status}</p>
      <button type="button" className="voice-exit" onClick={onExit} aria-label="Terminar a conversa por voz"><X size={18} /><span>Terminar</span></button>
    </div>
  );
}

export function VoiceStart({ onStart }: { onStart: () => void }) {
  if (!canTalk) return null;
  return <button type="button" className="voice-start" onClick={onStart}><Mic size={16} /><span>Falar</span></button>;
}
