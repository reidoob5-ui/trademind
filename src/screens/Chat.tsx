import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Check } from "lucide-react";
import type { Io, Option } from "../flows/io";
import { matchMany } from "../flows/io";
import { canListen, listen, whenSilent } from "../voice";
import { MessageAudio, PlayerBar, VoiceStage, VoiceStart, useVoiceMode, usePlayer } from "../player";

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
  const [multiple, setMultiple] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const answer = useRef<((a: { text: string; value?: string }) => void) | null>(null);
  const manyAnswer = useRef<((values: string[]) => void) | null>(null);
  const started = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const botTexts = bubbles.filter((b) => b.from === "bot").map((b) => b.text);
  const player = usePlayer(botTexts);
  const [talking, setTalking] = useState(false);
  const hint = options.length && options.length <= 5 ? `${multiple ? "Podes dizer várias, por exemplo" : "Podes dizer"}: ${options.map((o) => o.label).join(", ")}.` : "";
  const voice = useVoiceMode({
    active: talking,
    texts: botTexts.map((t, i) => (i === botTexts.length - 1 && hint ? `${t} ${hint}` : t)),
    ready: !waiting,
    onHeard: (t) => heardRef.current(t),
    onExit: () => setTalking(false),
  });
  const heardRef = useRef<(t: string) => void>(() => {});

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const say = (text: string) => {
      setBubbles((b) => [...b, { from: "bot", text }]);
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

  function confirmMany(chosen: string[] = selected) {
    if (!manyAnswer.current || !chosen.length) return;
    const values = [...chosen];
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

  heardRef.current = (t: string) => {
    if (multiple) {
      const found = matchMany(t, options).map((o) => o.value);
      if (found.length) return confirmMany(found);
      return setBubbles((b) => [...b, { from: "me", text: t }, { from: "bot", text: "Não percebi qual das opções. Diz outra vez." }]);
    }
    reply(t);
  };

  return (
    <section className="panel chat">
      <div className="chat-head">
        <div className="section-kicker">{title}</div>
        {!talking && <PlayerBar player={player} empty={!botTexts.length} />}
        {!talking && <VoiceStart onStart={() => { player.stop(); setTalking(true); }} />}
      </div>
      <div className="bubbles" aria-live="polite" ref={log}>
        {bubbles.map((b, i) => {
          const n = b.from === "bot" ? bubbles.slice(0, i).filter((x) => x.from === "bot").length : -1;
          const playing = n >= 0 && player.index === n && player.mode !== "idle";
          return (
            <div key={i} className={`message-row ${b.from}${playing ? " speaking" : ""}`}>
              <p className={b.from}>{b.text}</p>
              {n >= 0 && !talking && <MessageAudio active={playing && player.mode === "one"} onClick={() => player.playOne(n)} />}
            </div>
          );
        })}
        {waiting && <p className="bot typing">A preparar a próxima pergunta...</p>}
      </div>
      {options.length > 0 && !talking && (
        <div className={multiple ? "chips choice-list multiple" : "chips choice-list"} role={multiple ? "group" : undefined} aria-label={multiple ? "Seleciona todas as opções que se aplicam" : "Opções de resposta"}>
          {options.map((o) => (
            <button type="button" key={o.value} aria-pressed={multiple ? selected.includes(o.value) : undefined} className={multiple && selected.includes(o.value) ? "selected" : ""} onClick={() => multiple ? toggle(o.value) : reply(o.label, o.value)}>
              {multiple && selected.includes(o.value) && <Check size={15} />}
              <span>{o.label}</span>
            </button>
          ))}
          {multiple && <button type="button" className="choice-confirm" onClick={() => confirmMany()} disabled={!selected.length}>Confirmar seleção</button>}
        </div>
      )}
      {talking ? <VoiceStage status={voice.status} listening={voice.listening} onExit={() => setTalking(false)} /> : <Composer ready={!waiting} onSend={(t) => {
        if (multiple) {
          const found = matchMany(t, options).map((o) => o.value);
          if (found.length) setSelected((current) => Array.from(new Set([...current.filter((v) => v !== "none"), ...found])));
          else setBubbles((b) => [...b, { from: "me", text: t }, { from: "bot", text: "Não consegui identificar uma opção nessa resposta. Podes repetir ou marcar diretamente as opções." }]);
        } else reply(t);
      }} placeholder={multiple ? "Diz as opções..." : "Responde ou fala..."} />}
    </section>
  );
}
