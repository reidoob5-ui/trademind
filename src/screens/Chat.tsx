import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2, VolumeX, Send } from "lucide-react";
import type { Io, Option } from "../flows/io";
import { canListen, listen, speak } from "../voice";

interface Bubble {
  from: "bot" | "me";
  text: string;
}

export function Composer({ onSend, placeholder }: { onSend: (text: string) => void; placeholder: string }) {
  const [text, setText] = useState("");
  const [hearing, setHearing] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const send = (value: string) => {
    if (!value.trim()) return;
    setText("");
    onSend(value.trim());
  };
  const mic = () => {
    if (hearing) return stop.current?.();
    setHearing(true);
    stop.current = listen(send, () => setHearing(false));
  };
  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
      {canListen && (
        <button type="button" className={hearing ? "mic on" : "mic"} onClick={mic} aria-label={hearing ? "Parar gravação" : "Falar"} aria-pressed={hearing}>
          {hearing ? <MicOff size={19} strokeWidth={1.9} /> : <Mic size={19} strokeWidth={1.9} />}
        </button>
      )}
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={hearing ? "A ouvir..." : placeholder} aria-label="A tua resposta" />
      <button type="submit" className="send" aria-label="Enviar" disabled={!text.trim()}>
        <Send size={18} strokeWidth={2} />
      </button>
    </form>
  );
}

/** Corre um guião (ou a IA) como uma conversa. */
export default function Chat<T>({ title, run, onDone }: { title: string; run: (io: Io) => Promise<T>; onDone: (value: T) => void }) {
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [waiting, setWaiting] = useState(true);
  const [voice, setVoice] = useState(false);
  const voiceRef = useRef(false);
  const answer = useRef<((a: { text: string; value?: string }) => void) | null>(null);
  const started = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  voiceRef.current = voice;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const say = (text: string) => {
      setBubbles((b) => [...b, { from: "bot", text }]);
      if (voiceRef.current) speak(text);
    };
    run({
      say,
      ask: (text, opts = []) =>
        new Promise((resolve) => {
          say(text);
          setOptions(opts);
          setWaiting(false);
          answer.current = resolve;
        }),
    }).then(onDone);
  }, []);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
    end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [bubbles, options]);

  function reply(text: string, value?: string) {
    if (!answer.current) return;
    const resolve = answer.current;
    answer.current = null;
    setBubbles((b) => [...b, { from: "me", text }]);
    setOptions([]);
    setWaiting(true);
    resolve({ text, value });
  }

  return (
    <section className="panel chat">
      <div className="chat-head">
        <div className="section-kicker">{title}</div>
        <button type="button" className={voice ? "voice-toggle active" : "voice-toggle"} aria-pressed={voice} onClick={() => setVoice(!voice)}>
          {voice ? <Volume2 size={17} strokeWidth={1.9} /> : <VolumeX size={17} strokeWidth={1.9} />}
          <span>{voice ? "Voz ativa" : "Ouvir respostas"}</span>
        </button>
      </div>
      <div className="bubbles" aria-live="polite" ref={log}>
        {bubbles.map((b, i) => (
          <div key={i} className={`message-row ${b.from}`}>
            <p className={b.from}>{b.text}</p>
            {b.from === "bot" && (
              <button type="button" className="message-audio" onClick={() => speak(b.text)} aria-label="Ouvir esta resposta" title="Ouvir resposta">
                <Volume2 size={16} strokeWidth={1.8} />
              </button>
            )}
          </div>
        ))}
        {waiting && <p className="bot typing">A preparar resposta...</p>}
      </div>
      <div className="chips">
        {options.map((o) => <button type="button" key={o.value} onClick={() => reply(o.label, o.value)}>{o.label}</button>)}
      </div>
      <Composer onSend={(t) => reply(t)} placeholder="Escreve uma mensagem..." />
      <div ref={end} />
    </section>
  );
}
