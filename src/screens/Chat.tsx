import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Check } from "lucide-react";
import type { Io, Option } from "../flows/io";
import { matchMany } from "../flows/io";
import { canListen, listen } from "../voice";
import { t } from "../i18n";
import { MessageAudio, VoiceStage, VoiceStart, useVoiceMode, usePlayer } from "../player";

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
  // O microfone ouve uma resposta de cada vez, só quando o trader toca nele.
  const mic = () => {
    if (hearing) return stop.current?.();
    setHearing(true);
    stop.current = listen(send, () => { stop.current = null; setHearing(false); });
  };
  useEffect(() => () => stop.current?.(), []);
  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
      {canListen && (
        <button type="button" className={hearing ? "mic on" : "mic"} onClick={mic} aria-label={hearing ? t("Parar gravação") : t("Responder por voz")} aria-pressed={hearing}>
          {hearing ? <MicOff size={19} strokeWidth={1.9} /> : <Mic size={19} strokeWidth={1.9} />}
        </button>
      )}
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={hearing ? t("Estou a ouvir...") : placeholder} aria-label={t("A tua resposta")} />
      <button type="submit" className="send" aria-label={t("Enviar")} disabled={!text.trim()}>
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
  const optionList = options.map((o) => o.label).join(", ");
  const hint = options.length && options.length <= 5 ? (multiple ? t("Podes dizer várias, por exemplo: {options}.", { options: optionList }) : t("Podes dizer: {options}.", { options: optionList })) : "";
  const voice = useVoiceMode({
    active: talking,
    texts: botTexts.map((text, i) => (i === botTexts.length - 1 && hint ? `${text} ${hint}` : text)),
    ready: !waiting,
    onHeard: (heard) => heardRef.current(heard),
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

  heardRef.current = (heard: string) => {
    if (multiple) {
      const found = matchMany(heard, options).map((o) => o.value);
      if (found.length) return confirmMany(found);
      return setBubbles((b) => [...b, { from: "me", text: heard }, { from: "bot", text: t("Não percebi qual das opções. Diz outra vez.") }]);
    }
    reply(heard);
  };

  return (
    <section className="panel chat">
      <div className="chat-head">
        <div className="section-kicker">{title}</div>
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
        {waiting && <p className="bot typing">{t("A preparar a próxima pergunta...")}</p>}
      </div>
      {options.length > 0 && !talking && (
        <div className={multiple ? "chips choice-list multiple" : "chips choice-list"} role={multiple ? "group" : undefined} aria-label={multiple ? t("Seleciona todas as opções que se aplicam") : t("Opções de resposta")}>
          {options.map((o) => (
            <button type="button" key={o.value} aria-pressed={multiple ? selected.includes(o.value) : undefined} className={multiple && selected.includes(o.value) ? "selected" : ""} onClick={() => multiple ? toggle(o.value) : reply(o.label, o.value)}>
              {multiple && selected.includes(o.value) && <Check size={15} />}
              <span>{o.label}</span>
            </button>
          ))}
          {multiple && <button type="button" className="choice-confirm" onClick={() => confirmMany()} disabled={!selected.length}>{t("Confirmar seleção")}</button>}
        </div>
      )}
      {talking ? <VoiceStage status={voice.status} listening={voice.listening} onExit={() => setTalking(false)} /> : <Composer onSend={(typed) => {
        if (multiple) {
          const found = matchMany(typed, options).map((o) => o.value);
          if (found.length) setSelected((current) => Array.from(new Set([...current.filter((v) => v !== "none"), ...found])));
          else setBubbles((b) => [...b, { from: "me", text: typed }, { from: "bot", text: t("Não consegui identificar uma opção nessa resposta. Podes repetir ou marcar diretamente as opções.") }]);
        } else reply(typed);
      }} placeholder={multiple ? t("Diz as opções...") : t("Responde ou fala...")} />}
    </section>
  );
}
