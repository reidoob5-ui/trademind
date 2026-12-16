import { useEffect, useState } from "react";
import { entryAlerts, quickMoods, shouldAskMood } from "../../shared/alerts";
import { t, locale } from "../i18n";
import { tx } from "../../shared/t";
import { balanceOf, countOf, lossesCounted, nextStake, record, type Session } from "../../shared/management";
import { modeOf } from "../../shared/modes";
import { CLOSING } from "../../shared/messages";
import { MOODS, react, readMood, soundsHopeless } from "../../shared/mood";
import type { MoodTag, Outcome, TimeWindow } from "../../shared/types";
import { scheduleAllowsTrading } from "../../shared/schedule";
import { askAI } from "../ai";
import type { Day } from "../storage";
import { Composer } from "./Chat";
import { LiveSky } from "./Night";
import { DayClose, LiveDuplo, isDespair } from "./Duplo";
import Sos from "./Sos";
import type { SupportShareResult } from "../../shared/support";

const NAMES: Record<Outcome, string> = { win: tx("Win"), loss: tx("Loss"), draw: tx("Empate") };
const SUPPORT = tx("Mano, para tudo. Não carregues isso sozinho: liga agora a alguém de confiança. Se sentes que podes fazer mal a ti próprio, vai a um hospital ou pede a alguém que fique contigo.");

export default function SessionScreen({ day, ai, letter, onChange, rate, onDiary, history = [], today = "", duplo = true, supportName, onRequestSupport, dailyCommitment, windows }: { day: Day; ai: boolean; letter: string; onChange: (d: Day) => void; rate?: number; onDiary?: () => void; history?: Day[]; today?: string; supportName?: string; onRequestSupport?: () => Promise<SupportShareResult>; dailyCommitment?: string; windows?: TimeWindow[]; duplo?: boolean }) {
  const { session } = day;
  const [now, setNow] = useState(Date.now());
  const [reply, setReply] = useState("");
  const [undo, setUndo] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [sos, setSos] = useState(false);
  const [sharingSupport, setSharingSupport] = useState(false);
  const [supportStatus, setSupportStatus] = useState("");
  const [stakeText, setStakeText] = useState("");
  const [pnlText, setPnlText] = useState("");
  const wait = Math.max(0, Math.ceil((day.cooldownUntil - now) / 1000));
  const tradingAllowed = windows === undefined || scheduleAllowsTrading(windows, new Date(now));

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const money = (n: number) => new Intl.NumberFormat(locale(), { style: "currency", currency: session.rules.currency }).format(n);
  const result = balanceOf(session) - session.rules.startingBalance;
  const last = session.entries[session.entries.length - 1];

  const forex = modeOf(session.rules) === "forex";
  const alerts = session.entries.length ? entryAlerts(session, session.entries.length - 1) : [];

  function tap(outcome: Outcome) {
    if (windows !== undefined && !scheduleAllowsTrading(windows, new Date())) {
      setReply(t("O horário terminou. Não registes nem inicies novas operações fora das janelas definidas."));
      return;
    }
    const stake = Number(stakeText.replace(",", "."));
    const pnl = Number(pnlText.replace(",", "."));
    const next = record(session, outcome, { stake: stakeText && stake > 0 ? stake : undefined, pnl: forex && pnlText && pnl >= 0 ? pnl : undefined });
    setUndo(session);
    setReply("");
    setStakeText("");
    setPnlText("");
    // Uma pergunta só, e só quando faz sentido: depois de um loss ou de uma sequência de wins.
    onChange({ ...day, session: next, askMood: shouldAskMood(next), cooldownUntil: 0 });
  }

  function feel(tag: MoodTag, note: string, aiReply?: string) {
    const r = react(tag, last.outcome, session);
    const entries = [...session.entries.slice(0, -1), { ...last, mood: { tag, note } }];
    const ended = session.ended ?? (r.close ? "protected" : null);
    // A frase de proteção é sempre a do código; a da IA só substitui quando não há travão.
    if (session.ended) setReply(t("Registei como estás. Hoje já está fechado: agora é descansar."));
    else setReply(r.cooldownMs || r.close || !aiReply ? r.reply : aiReply);
    setUndo(null);
    onChange({ ...day, session: { ...session, entries, ended }, askMood: false, cooldownUntil: !ended && r.cooldownMs ? Date.now() + r.cooldownMs : 0 });
  }

  async function say(text: string) {
    if (soundsHopeless(text)) {
      setReply(t(SUPPORT));
      return onChange({ ...day, session: { ...session, ended: session.ended ?? "protected" }, askMood: false, cooldownUntil: 0 });
    }
    const local = readMood(text);
    if (ai) {
      setBusy(true);
      try {
        const r = await askAI("mood", [{ role: "user", content: `Resultado: ${NAMES[last.outcome]}. Sinto: ${text}` }]);
        const tag = r.data?.tag as MoodTag;
        // Se as palavras falam em recuperar, isso manda, diga a IA o que disser.
        if (tag in MOODS) return feel(local === "recover" ? "recover" : tag, text, r.reply);
      } catch {
        /* sem IA: seguimos pelas palavras */
      } finally {
        setBusy(false);
      }
    }
    if (local) feel(local, text);
    else setReply(t("Não apanhei o sentimento. Toca no que está mais perto."));
  }

  const companion = (
    <>
      {day.askMood && last && (
        <div className="companion">
          <p className="bot">{t("{outcome} registado. Como te sentes agora?", { outcome: t(NAMES[last.outcome]) })}</p>
          {reply && <p className="bot">{reply}</p>}
          <div className="chips">
            {quickMoods(last.outcome).map((tag) => <button type="button" key={tag} disabled={busy} onClick={() => feel(tag, "")}>{t(MOODS[tag])}</button>)}
          </div>
          <Composer onSend={say} placeholder={t("Ou conta-me (fala ou escreve)")} />
          <button type="button" className="link-button" onClick={() => { setReply(""); onChange({ ...day, askMood: false }); }}>{t("Agora não")}</button>
          {undo && <button type="button" className="link-button" onClick={() => { onChange({ ...day, session: undo, askMood: false }); setUndo(null); }}>{t("Toquei por engano")}</button>}
        </div>
      )}
      {!day.askMood && reply && <p className="bubble bot" role="status">{reply}</p>}
      {alerts.map((a) => <p key={a.code} className={a.level === "danger" ? "notice risk" : "notice"} role="alert">{a.level === "danger" ? "⚠️ " : ""}{a.text}</p>)}
    </>
  );

  const preview = !session.ended && !day.askMood && nextStake(session) > 0;
  async function requestSupport() {
    if (!onRequestSupport) return;
    setSharingSupport(true);
    setSupportStatus("");
    try {
      const result = await onRequestSupport();
      const messages: Record<SupportShareResult, string> = {
        shared: t("Abre-se a partilha. Confirma tu o destinatário antes de enviar."),
        copied: t("Pedido copiado. Escolhe tu a pessoa e envia quando estiveres pronto."),
        cancelled: "",
      };
      setSupportStatus(messages[result]);
    } catch (error) {
      setSupportStatus(error instanceof Error ? error.message : t("Não consegui abrir a partilha. Tenta contactar a pessoa diretamente."));
    } finally {
      setSharingSupport(false);
    }
  }
  const sheet = (
    <>
      <div className="stats">
        <div><span>{t("Banca")}</span><b>{money(balanceOf(session))}</b></div>
        <div><span>{t("Resultado")}</span><b className={result < 0 ? "neg" : result > 0 ? "pos" : ""}>{result > 0 ? "+" : ""}{money(result)}</b></div>
        <div><span>{t("Wins")}</span><b>{countOf(session, "win")}{session.rules.stopWins ? ` / ${session.rules.stopWins}` : ""}</b></div>
        <div><span>{session.rules.stopLossMode === "consecutive" ? t("Losses seguidos") : t("Losses na sessão")}</span><b>{lossesCounted(session)} / {session.rules.stopLosses}</b></div>
      </div>
      {session.rules.planStopLosses && !session.ended && <p className="small" role="note">{t("Travão de hoje: o teu plano diz {n} losses, mas hoje a sessão fecha no 1.º loss e a entrada é metade. Só vale para hoje.", { n: session.rules.planStopLosses })}</p>}
      <table>
        <thead><tr><th>#</th><th>{t("Entrada")}</th><th>{t("Resultado")}</th><th>{t("Banca")}</th></tr></thead>
        <tbody>
          {session.entries.map((e, i) => (
            <tr key={i}>
              <td>{i + 1}</td><td>{money(e.stake)}</td>
              <td className={e.pnl < 0 ? "neg" : e.pnl > 0 ? "pos" : ""}>{t(NAMES[e.outcome])}{e.mood && <small> · {t(MOODS[e.mood.tag])}</small>}</td>
              <td>{money(e.balance)}</td>
            </tr>
          ))}
          {preview && (
            <tr className="next">
              <td>{session.entries.length + 1}</td><td>{money(nextStake(session))}</td>
              <td><span className="pos">{t("se win")}</span><br /><span className="neg">{t("se loss")}</span></td>
              <td>{money(balanceOf(record(session, "win")))}<br />{money(balanceOf(record(session, "loss")))}</td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );

  if (session.ended) {
    const closing = CLOSING[session.ended];
    return (
      <section className="panel">
        <div className="section-kicker">{t("SESSÃO FECHADA")}</div>
        <h2>{t(closing.title)}</h2>
        <p className="lead">{t(closing.messages[Number(day.date.slice(-2)) % closing.messages.length])}</p>
        {dailyCommitment && <p className="commitment-reminder"><b>{t("A regra que escolheste proteger:")}</b> {dailyCommitment}</p>}
        {letter && (session.ended === "stop_loss" || session.ended === "protected") && <div className="letter"><div className="section-kicker">{t("TU, NUM DIA CALMO, ESCREVESTE:")}</div><p>{letter}</p></div>}
        {supportName && onRequestSupport && ["stop_loss", "protected", "stopped_by_trader"].includes(session.ended) && (
          <div className="notice">
            <p>{t("Combinaste pedir apoio a {name}. Não envio nada sem a tua confirmação.", { name: supportName })}</p>
            <button type="button" className="primary-button" disabled={sharingSupport} onClick={requestSupport}>{sharingSupport ? t("A preparar...") : t("Pedir apoio a {name}", { name: supportName })}</button>
            {supportStatus && <p className="small" role="status">{supportStatus}</p>}
          </div>
        )}
        {companion}
        {sheet}
        {/* Quando a app fechou a sessão para proteger, não se oferece simulação. */}
        {session.ended !== "protected" && <LiveSky session={session} rate={rate} days={history} />}
        {duplo && <DayClose day={day} days={history} today={today || day.date} rate={rate ?? 50} />}
        <fieldset className="question">
          <legend>{t("Todas as entradas respeitaram o teu setup?")}</legend>
          <div className="chips">
            <button type="button" aria-pressed={day.followedPlan === true} onClick={() => onChange({ ...day, followedPlan: true })}>{t("Sim")}</button>
            <button type="button" aria-pressed={day.followedPlan === false} onClick={() => onChange({ ...day, followedPlan: false })}>{t("Não")}</button>
          </div>
        </fieldset>
        <p className="small">{t("O que levas de hoje?")}</p>
        {day.note && <p className="bubble me">{day.note}</p>}
        <Composer onSend={(text) => onChange({ ...day, note: day.note ? `${day.note} ${text}` : text })} placeholder={t("Fala ou escreve")} />
        <p className="notice">{t("Esta sessão já está guardada no Diário. O dia vira à meia-noite (00:00); a partir daí podes fazer um novo check-in.")}</p>
        {onDiary && <button type="button" className="primary-button" onClick={onDiary}>{t("Ver no Diário")}</button>}
      </section>
    );
  }

  const stop = () => { setSos(false); onChange({ ...day, session: { ...session, ended: "stopped_by_trader" }, askMood: false, cooldownUntil: 0 }); };

  return (
    <section className="panel">
      {sos && <Sos letter={letter} onClose={() => setSos(false)} onStop={stop} />}
      <div className="section-kicker">{t("SESSÃO AO VIVO")}</div>
      {dailyCommitment && <p className="commitment-reminder"><b>{t("A regra que escolheste proteger:")}</b> {dailyCommitment}</p>}
      {!tradingAllowed && <p className="notice risk" role="status">{t("Janela de negociação encerrada. As ações de entrada estão bloqueadas até ao próximo horário definido.")}</p>}
      <div className="stake">{tradingAllowed ? money(nextStake(session)) : t("Bloqueado")}</div>
      <p className="small center">{tradingAllowed ? t("valor da próxima entrada") : t("fora do horário do teu plano")}</p>
      <details className="deeper"><summary>{t("O teu setup (confere antes de entrar)")}</summary><ul className="rules">{session.rules.setupRules.map((r) => <li key={r}>{r}</li>)}</ul></details>
      {companion}
      {!day.askMood && (wait > 0 ? (
        <div className="breathe" role="status">
          <p className="lead center">{t("Pausa. Inspira 4 segundos, solta em 6.")}</p>
          <div className="stake">{Math.floor(wait / 60)}:{String(wait % 60).padStart(2, "0")}</div>
        </div>
      ) : (
        <div className="outcomes">
          <button type="button" className="win" disabled={!tradingAllowed} onClick={() => tap("win")}>WIN</button>
          <button type="button" className="loss" disabled={!tradingAllowed} onClick={() => tap("loss")}>LOSS</button>
          <button type="button" disabled={!tradingAllowed} onClick={() => tap("draw")}>{t("Empate")}</button>
        </div>
      ))}
      {!day.askMood && wait <= 0 && (
        <details className="deeper">
          <summary>{forex ? t("Entrei com outro valor ou o resultado foi diferente") : t("Entrei com outro valor")}</summary>
          <label className="field"><span>{t("Valor que usei ({currency})", { currency: session.rules.currency })}</span><input type="number" inputMode="decimal" min={0} disabled={!tradingAllowed} value={stakeText} onChange={(e) => setStakeText(e.target.value)} placeholder={String(nextStake(session))} /></label>
          {forex && <label className="field"><span>{t("Resultado em valor, sem sinal ({currency})", { currency: session.rules.currency })}</span><input type="number" inputMode="decimal" min={0} disabled={!tradingAllowed} value={pnlText} onChange={(e) => setPnlText(e.target.value)} /></label>}
          <p className="small">{t("Preenche antes de tocar em WIN ou LOSS. Se não preencheres, uso o valor do plano. Dizer a verdade aqui é o que te protege.")}</p>
        </details>
      )}
      {sheet}
      {duplo && !day.askMood && <LiveDuplo session={session} days={history} rate={rate ?? 50} despair={isDespair(session)} onPause={() => setSos(true)} />}
      <LiveSky session={session} rate={rate} days={history} />
      <button type="button" className="stop-button" onClick={() => setSos(true)}>{t("SOS · estou a perder o controlo")}</button>
      <button type="button" className="link-button" onClick={stop}>{t("Vou parar por hoje")}</button>
    </section>
  );
}
