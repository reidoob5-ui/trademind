import { useLayoutEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { t } from "../i18n";
import { tx } from "../../shared/t";
import { soundsHopeless } from "../../shared/mood";
import { TALK_STARTERS, TALK_SUPPORT } from "../../shared/talk";
import { aiFailureMessage, askAI, type Message } from "../ai";
import { MessageAudio, VoiceStage, VoiceStart, useVoiceMode, usePlayer } from "../player";
import { Composer } from "./Chat";

const OPENING = tx("Aqui não há sessão nem gráfico. Podes falar do que quiseres: uma perda que ficou, vontade de recuperar, nervosismo, ou só pensar alto antes de operar. Eu ouço.");

/** Conversa livre com o companheiro. Só com IA ativa; o histórico fica na memória e desaparece ao sair. */
export default function Talk({ enabled, context }: { enabled: boolean; context: string }) {
  const [history, setHistory] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const botTexts = [t(OPENING), ...history.filter((m) => m.role === "assistant").map((m) => m.content)];
  const player = usePlayer(botTexts);
  const [talking, setTalking] = useState(false);
  const heardRef = useRef<(t: string) => void>(() => {});
  const voice = useVoiceMode({ active: talking, texts: botTexts, ready: !busy, onHeard: (heard) => heardRef.current(heard), onExit: () => setTalking(false) });

  useLayoutEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [history, busy]);

  if (!enabled)
    return (
      <section className="panel chat">
        <div className="section-kicker">{t("CONVERSAR")}</div>
        <p className="notice">{t("A conversa livre precisa da IA e de uma conta com a opção de IA aceite. Podes ativá-la ao refazer o plano, ou continuar pelo check-in guiado.")}</p>
      </section>
    );

  heardRef.current = (heard) => { void send(heard); };

  async function send(text: string) {
    if (busy) return;
    setError("");
    const next: Message[] = [...history, { role: "user", content: text }];
    if (soundsHopeless(text)) {
      setHistory([...next, { role: "assistant", content: t(TALK_SUPPORT) }]);
      return;
    }
    setHistory(next);
    setBusy(true);
    try {
      const reply = await askAI("talk", next.slice(-20), context);
      setHistory([...next, { role: "assistant", content: reply.reply }]);
    } catch (e) {
      setError(aiFailureMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel chat">
      <div className="chat-head">
        <div className="section-kicker">{t("CONVERSAR · LIVRE")}</div>
        {!talking && <VoiceStart onStart={() => { player.stop(); setTalking(true); }} />}
      </div>
      <div className="bubbles" aria-live="polite" ref={log}>
        <div className={`message-row bot${player.index === 0 && player.mode !== "idle" ? " speaking" : ""}`}><p className="bot">{t(OPENING)}</p>{!talking && <MessageAudio active={player.index === 0 && player.mode === "one"} onClick={() => player.playOne(0)} />}</div>
        {history.map((m, i) => {
          const n = m.role === "assistant" ? 1 + history.slice(0, i).filter((x) => x.role === "assistant").length : -1;
          const playing = n >= 0 && player.index === n && player.mode !== "idle";
          return (
            <div key={i} className={`message-row ${m.role === "user" ? "me" : "bot"}${playing ? " speaking" : ""}`}>
              <p className={m.role === "user" ? "me" : "bot"}>{m.content}</p>
              {n >= 0 && !talking && <MessageAudio active={playing && player.mode === "one"} onClick={() => player.playOne(n)} />}
            </div>
          );
        })}
        {busy && <p className="bot typing">{t("A pensar...")}</p>}
        {error && <p className="bot">{error}</p>}
      </div>
      {!history.length && !talking && (
        <div className="chips choice-list" aria-label={t("Sugestões para começar")}>
          {TALK_STARTERS.map((s) => <button type="button" key={s} onClick={() => send(t(s))}><MessageCircle size={15} /><span>{t(s)}</span></button>)}
        </div>
      )}
      {talking ? <VoiceStage status={voice.status} listening={voice.listening} onExit={() => setTalking(false)} /> : <Composer onSend={send} placeholder={t("Escreve ou fala à vontade...")} />}
      <p className="fineprint">{t("Conversa com IA: o texto é enviado ao serviço de IA para responder e não fica guardado depois de saíres. Não dou sinais nem promessas de lucro, e as contas da banca são feitas pela app.")}</p>
    </section>
  );
}
