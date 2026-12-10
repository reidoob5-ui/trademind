import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import { canSpeak, speak, stopSpeaking } from "./voice";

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
