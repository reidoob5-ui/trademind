import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2, VolumeX, Send, Check } from "lucide-react";
import type { Io, Option } from "../flows/io";
import { matchMany } from "../flows/io";
import { canListen, listen, speak, whenSilent } from "../voice";

interface Bubble {
  from: "bot" | "me";
  text: string;
}

/** Microfone automático: depois de ligado, mantém-se ligado em todas as respostas até o trader o desligar. */
let handsFree = false;
const FATAL = ["not-allowed", "service-not-allowed", "audio-capture"];

/** `ready` indica que é a vez do trader responder; com ele, o microfone abre sozinho a cada pergunta. */
export function Composer({ onSend, placeholder, ready }: { onSend: (text: string) => void; placeholder: string; ready?: boolean }) {
  const [text, setText] = useState("");
  const [hearing, setHearing] = useState(false);
  const [auto, setAuto] = useState(handsFree && ready !== undefined);
  const stop = useRef<(() => void) | null>(null);
  const sender = useRef(onSend);
  sender.current = onSend;
  const send = (value: string) => {
    if (!value.trim()) return;
    setText("");
    sender.current(value.trim());
  };
  const start = () => {
    if (stop.current) return;
    setHearing(true);
    stop.current = listen(send, (error) => {
      stop.current = null;
      setHearing(false);
      if (error && FATAL.includes(error)) { handsFree = false; setAuto(false); }
    });
  };
  const mic = () => {
    if (ready === undefined) return hearing ? stop.current?.() : start();
    if (auto) {
      handsFree = false;
      setAuto(false);
      stop.current?.();
    } else {
      handsFree = true;
      setAuto(true);
    }
  };
  useEffect(() => {
    if (!auto || !ready || hearing) return;
    let cancel = () => {};
    const timer = setTimeout(() => { cancel = whenSilent(start); }, 350);
    return () => { clearTimeout(timer); cancel(); };
  }, [auto, ready, hearing]);
  useEffect(() => () => stop.current?.(), []);
  const on = hearing || auto;
  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
      {canListen && (
        <button type="button" className={on ? "mic on" : "mic"} onClick={mic} aria-label={auto ? "Desligar o microfone automático" : hearing ? "Parar gravação" : ready === undefined ? "Responder por voz" : "Ligar o microfone automático"} aria-pressed={on} title={auto ? "Microfone automático ligado: toca para desligar" : "Toca uma vez e o microfone abre em todas as respostas"}>
          {on ? <MicOff size={19} strokeWidth={1.9} /> : <Mic size={19} strokeWidth={1.9} />}
        </button>
      )}
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={hearing ? "Estou a ouvir..." : auto ? "Microfone automático ligado" : placeholder} aria-label="A tua resposta" />
      <button type="submit" className="send" aria-label="Enviar" disabled={!text.trim()}>
        <Send size={18} strokeWidth={2} />
      </button>
    </form>
  );
}

/** Conversa guiada: resposta por toque, seleção múltipla ou voz. */
export default function Chat<T>({ title, run, onDone }: { title: string; run: (io: Io) => Promise<T>; onDone: (value: T) => void }) {
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [waiting, setWaiting] = useState(true);
  const [voice, setVoice] = useState(false);
  const [multiple, setMultiple] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const voiceRef = useRef(false);
  const answer = useRef<((a: { text: string; value?: string }) => void) | null>(null);
  const manyAnswer = useRef<((values: string[]) => void) | null>(null);
  const started = useRef(false);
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
      ask: (text, opts = []) => new Promise((resolve) => {
        setOptions(opts);
        setMultiple(false);
        setSelected([]);
        setWaiting(false);
        answer.current = resolve;
        say(text);
      }),
      askMany: (text, opts) => new Promise((resolve) => {
        setOptions(opts);
        setMultiple(true);
        setSelected([]);
        setWaiting(false);
        manyAnswer.current = resolve;
        say(text);
      }),
    }).then(onDone);
  }, []);

  // Mantém a conversa no fim dentro do painel, sem deslocar a página inteira.
  useLayoutEffect(() => {
    const container = log.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [bubbles, options, selected]);

  function reply(text: string, value?: string) {
    if (multiple) {
      const found = matchMany(text, options).map((o) => o.value);
      if (found.length) {
        setSelected((current) => Array.from(new Set([...current, ...found])));
        return;
      }
    }
    if (!answer.current) return;
    const resolve = answer.current;
    answer.current = null;
    setBubbles((b) => [...b, { from: "me", text }]);
    setOptions([]);
    setWaiting(true);
    resolve({ text, value });
  }

  function toggle(value: string) {
    setSelected((current) => {
      if (value === "none") return current.includes("none") ? [] : ["none"];
      const withoutNone = current.filter((v) => v !== "none");
      return withoutNone.includes(value) ? withoutNone.filter((v) => v !== value) : [...withoutNone, value];
    });
  }

  function confirmMany() {
    if (!manyAnswer.current || !selected.length) return;
    const values = [...selected];
    const resolve = manyAnswer.current;
    const labels = values.map((v) => options.find((o) => o.value === v)?.label ?? v);
    manyAnswer.current = null;
    setBubbles((b) => [...b, { from: "me", text: labels.join(", ") }]);
    setOptions([]);
    setSelected([]);
    setMultiple(false);
    setWaiting(true);
    // "none" is a valid explicit answer meaning no selected items.
    resolve?.(values.includes("none") ? [] : values);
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
            {b.from === "bot" && <button type="button" className="message-audio" onClick={() => speak(b.text)} aria-label="Ouvir esta resposta" title="Ouvir resposta"><Volume2 size={16} strokeWidth={1.8} /></button>}
          </div>
        ))}
        {waiting && <p className="bot typing">A preparar a próxima pergunta...</p>}
      </div>
      {options.length > 0 && (
        <div className={multiple ? "chips choice-list multiple" : "chips choice-list"} role={multiple ? "group" : undefined} aria-label={multiple ? "Seleciona todas as opções que se aplicam" : "Opções de resposta"}>
          {options.map((o) => (
            <button type="button" key={o.value} aria-pressed={multiple ? selected.includes(o.value) : undefined} className={multiple && selected.includes(o.value) ? "selected" : ""} onClick={() => multiple ? toggle(o.value) : reply(o.label, o.value)}>
              {multiple && selected.includes(o.value) && <Check size={15} />}
              <span>{o.label}</span>
            </button>
          ))}
          {multiple && <button type="button" className="choice-confirm" onClick={confirmMany} disabled={!selected.length}>Confirmar seleção</button>}
        </div>
      )}
      <Composer ready={!waiting} onSend={(t) => {
        if (multiple) {
          const found = matchMany(t, options).map((o) => o.value);
          if (found.length) setSelected((current) => Array.from(new Set([...current.filter((v) => v !== "none"), ...found])));
          else setBubbles((b) => [...b, { from: "me", text: t }, { from: "bot", text: "Não consegui identificar uma opção nessa resposta. Podes repetir ou marcar diretamente as opções." }]);
        } else reply(t);
      }} placeholder={multiple ? "Também podes dizer as opções..." : "Responde por voz ou escreve..."} />
    </section>
  );
}
