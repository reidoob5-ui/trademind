import { useLayoutEffect, useRef, useState } from "react";
import { MessageCircle, Volume2, VolumeX } from "lucide-react";
import { soundsHopeless } from "../../shared/mood";
import { TALK_STARTERS, TALK_SUPPORT } from "../../shared/talk";
import { aiFailureMessage, askAI, type Message } from "../ai";
import { speak } from "../voice";
import { Composer } from "./Chat";

const OPENING = "Aqui não há sessão nem gráfico. Podes falar do que quiseres: uma perda que ficou, vontade de recuperar, nervosismo, ou só pensar alto antes de operar. Eu ouço.";

/** Conversa livre com o companheiro. Só com IA ativa; o histórico fica na memória e desaparece ao sair. */
export default function Talk({ enabled, context }: { enabled: boolean; context: string }) {
  const [history, setHistory] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [history, busy]);

  if (!enabled)
    return (
      <section className="panel chat">
        <div className="section-kicker">CONVERSAR</div>
        <p className="notice">A conversa livre precisa da IA e de uma conta com a opção de IA aceite. Podes ativá-la ao refazer o plano, ou continuar pelo check-in guiado.</p>
      </section>
    );

  async function send(text: string) {
    if (busy) return;
    setError("");
    const next: Message[] = [...history, { role: "user", content: text }];
    if (soundsHopeless(text)) {
      setHistory([...next, { role: "assistant", content: TALK_SUPPORT }]);
      if (voice) speak(TALK_SUPPORT);
      return;
    }
    setHistory(next);
    setBusy(true);
    try {
      const reply = await askAI("talk", next.slice(-20), context);
      setHistory([...next, { role: "assistant", content: reply.reply }]);
      if (voice) speak(reply.reply);
    } catch (e) {
      setError(aiFailureMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel chat">
      <div className="chat-head">
        <div className="section-kicker">CONVERSAR · LIVRE</div>
        <button type="button" className={voice ? "voice-toggle active" : "voice-toggle"} aria-pressed={voice} onClick={() => setVoice(!voice)}>
          {voice ? <Volume2 size={17} strokeWidth={1.9} /> : <VolumeX size={17} strokeWidth={1.9} />}
          <span>{voice ? "Voz ativa" : "Ouvir respostas"}</span>
        </button>
      </div>
      <div className="bubbles" aria-live="polite" ref={log}>
        <div className="message-row bot"><p className="bot">{OPENING}</p></div>
        {history.map((m, i) => (
          <div key={i} className={`message-row ${m.role === "user" ? "me" : "bot"}`}>
            <p className={m.role === "user" ? "me" : "bot"}>{m.content}</p>
            {m.role === "assistant" && <button type="button" className="message-audio" onClick={() => speak(m.content)} aria-label="Ouvir esta resposta" title="Ouvir resposta"><Volume2 size={16} strokeWidth={1.8} /></button>}
          </div>
        ))}
        {busy && <p className="bot typing">A pensar...</p>}
        {error && <p className="bot">{error}</p>}
      </div>
      {!history.length && (
        <div className="chips choice-list" aria-label="Sugestões para começar">
          {TALK_STARTERS.map((s) => <button type="button" key={s} onClick={() => send(s)}><MessageCircle size={15} /><span>{s}</span></button>)}
        </div>
      )}
      <Composer ready={!busy} onSend={send} placeholder="Escreve ou fala à vontade..." />
      <p className="fineprint">Conversa com IA: o texto é enviado ao serviço de IA para responder e não fica guardado depois de saíres. Não dou sinais nem promessas de lucro, e as contas da banca são feitas pela app.</p>
    </section>
  );
}
