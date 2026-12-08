import { useEffect, useState } from "react";
import { Brain } from "lucide-react";
import { balanceOf, createSession } from "../shared/management";
import type { CheckInResult } from "../shared/types";
import { checkInFlow } from "./flows/checkin";
import { setupFlow, summary } from "./flows/setup";
import { choose } from "./flows/io";
import Chat from "./screens/Chat";
import Diary from "./screens/Diary";
import Progress from "./screens/Progress";
import SessionScreen from "./screens/Session";
import Pricing from "./Pricing";
import { pull, push } from "./sync";
import Brand from "./Brand";
import { EMPTY, RECHECK_HOURS, dateKey, load, save, storageKey, streak, type Data, type Day } from "./storage";
import "./app.css";

const TABS = { today: "Hoje", diary: "Diário", progress: "Evolução", plan: "Meu plano", pricing: "Planos" } as const;

export default function App({ userId, onSignOut }: { userId?: string; onSignOut: () => Promise<void> }) {
  const key = storageKey(userId);
  const [data, setData] = useState<Data>(() => load(key));
  const [tab, setTab] = useState<keyof typeof TABS>("today");
  const [editing, setEditing] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => save(key, data), [key, data]);

  // Primeiro junta com o que está na conta; só depois mostra a app, para não ignorar um stop de outro aparelho.
  const [synced, setSynced] = useState(!userId);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!userId) return;
    pull(userId, load(key))
      .then((merged) => setData(merged))
      .catch(() => setOffline(true))
      .finally(() => setSynced(true));
  }, [userId, key]);
  useEffect(() => {
    if (!userId || !synced) return;
    const timer = setTimeout(() => push(userId, data).then(() => setOffline(false), () => setOffline(true)), 800);
    return () => clearTimeout(timer);
  }, [userId, synced, data]);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  const today = data.days.find((d) => d.date === dateKey());
  const check = data.check?.date === dateKey() ? data.check : null;
  const hours = check ? (Date.now() - check.at) / 3_600_000 : 0;
  const fresh = check && hours < (check.result.verdict === "not_today" ? RECHECK_HOURS.notToday : RECHECK_HOURS.passed) ? check : null;
  const updateDay = (day: Day) => setData((c) => ({ ...c, days: c.days.map((d) => (d.date === day.date ? day : d)) }));

  function openSession(balance: number) {
    if (!data.profile || !fresh) return;
    const session = createSession({ ...data.profile, startingBalance: balance }, fresh.result.verdict === "caution");
    const day: Day = { date: dateKey(), feeling: fresh.feeling, session, askMood: false, cooldownUntil: 0, followedPlan: null, note: "", startedAt: Date.now() };
    setData((c) => ({ ...c, days: [...c.days.filter((d) => d.date !== day.date), day] }));
  }

  const last = data.days[data.days.length - 1];
  const days = streak(data.days);

  if (!synced) return <main className="shell"><nav className="topbar"><Brand /></nav><section className="panel">A carregar os teus dados...</section></main>;

  const saveProfile = (profile: Data["profile"]) => {
    setData((c) => ({ ...c, profile, profileAt: Date.now(), cloud: !!userId }));
    setEditing(false);
    setTab("today");
  };
  const useAI = !!userId && data.ai;

  const setupChat = (
    <Chat
      key="setup"
      title="VAMOS MONTAR O TEU PLANO"
      run={async (io) => {
        const consent = await choose(io, userId
          ? "Antes de começar: aceitas que eu guarde o teu plano, check-ins e diário neste aparelho e na tua conta (até 90 dias)? Para conversares livremente, as mensagens passam por um serviço de IA (Vercel e Anthropic). Se usares o microfone, é o teu navegador que passa a voz a texto."
          : "Antes de começar: aceitas que eu guarde o teu plano e diário neste aparelho (até 90 dias)?",
          [{ label: "Aceito tudo", value: "all", words: /tudo|aceito|sim/ }, ...(userId ? [{ label: "Aceito, sem IA", value: "noai", words: /sem ia/ }] : []), { label: "Não aceito", value: "no", words: /nao/ }]);
        if (consent === "no") {
          await choose(io, "Sem guardar o plano não te consigo acompanhar. Quando quiseres, toca em aceitar.", [{ label: "Aceito, sem IA", value: "noai", words: /aceito|sim/ }]);
        }
        const ai = !!userId && consent === "all";
        setData((c) => ({ ...c, ai }));
        return setupFlow(io, ai);
      }}
      onDone={saveProfile}
    />
  );

  return (
    <main className="shell">
      <nav className="topbar">
        <Brand />
        <div className="top-status">
          {days > 0 && <span>{days} {days === 1 ? "DIA" : "DIAS"} NO PLANO</span>}
          <button type="button" className="nav-button" onClick={onSignOut}>Sair</button>
        </div>
      </nav>
      {data.profile && (
        <div className="tabs">
          {Object.entries(TABS).map(([k, label]) => (
            <button type="button" key={k} aria-current={tab === k} onClick={() => { setTab(k as keyof typeof TABS); setEditing(false); }}>{label}</button>
          ))}
        </div>
      )}

      {!data.profile || editing ? (
        setupChat
      ) : tab === "plan" ? (
        <section className="panel">
          <div className="section-kicker">O TEU PLANO</div>
          <h2>As regras que combinaste</h2>
          <p className="lead">{summary(data.profile)}</p>
          <ul className="rules">{data.profile.setupRules.map((r) => <li key={r}>{r}</li>)}</ul>
          <button type="button" className="primary-button" onClick={() => setEditing(true)}>Mudar a conversar</button>
        </section>
      ) : tab === "diary" ? (
        <Diary days={data.days} onErase={() => { setData({ ...EMPTY, erasedAt: Date.now() }); setTab("today"); }} />
      ) : tab === "progress" ? (
        <Progress checks={data.checks} days={data.days} letter={data.letter} onLetter={(letter) => setData((c) => ({ ...c, letter, letterAt: Date.now() }))} />
      ) : tab === "pricing" ? (
        <Pricing />
      ) : today ? (
        <SessionScreen day={today} ai={useAI} letter={data.letter} onChange={updateDay} />
      ) : fresh ? (
        <Result key={fresh.at} result={fresh.result} balance={last ? balanceOf(last.session) : data.profile.startingBalance} currency={data.profile.currency} onOpen={openSession} />
      ) : (
        <Chat
          key={`check-${dateKey()}`}
          title="CHECK-IN · SÓ UMA CONVERSA"
          run={(io) => checkInFlow(io, useAI)}
          onDone={({ result, feeling }) =>
            setData((c) => {
              const at = Date.now();
              const date = dateKey();
              return { ...c, check: { at, date, feeling, result }, checks: [...c.checks, { at, date, feeling, verdict: result.verdict, areas: result.areas }] };
            })
          }
        />
      )}

      {offline && <p className="small" role="status">Sem sincronização agora: os dados estão guardados só neste aparelho.</p>}

      <footer>
        <div className="footer-brand"><Brain size={16} /> TRADEMIND</div>
        <span>Não é broker, não dá sinais e não promete lucro.</span>
      </footer>
    </main>
  );
}

function Result({ result, balance, currency, onOpen }: { result: CheckInResult; balance: number; currency: string; onOpen: (balance: number) => void }) {
  const [value, setValue] = useState(String(balance));
  return (
    <section className={`panel verdict ${result.verdict}`}>
      <div className="section-kicker">RESULTADO DO CHECK-IN</div>
      <h2>{result.label}</h2>
      <p className="lead">{result.message}</p>
      {result.reasons.length > 0 && <ul className="rules">{result.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      {result.needsSupport && (
        <p className="notice">Mano, não carregues isso sozinho. Fala hoje com alguém de confiança ou com um profissional de saúde. Se sentes que podes fazer mal a ti próprio, vai já a um hospital ou pede a alguém que fique contigo.</p>
      )}
      {result.verdict === "not_today" ? (
        <p className="notice">Podes voltar a fazer o check-in daqui a {RECHECK_HOURS.notToday} horas. Vai comer, descansar ou falar com alguém.</p>
      ) : (
        <>
          <label className="field">
            <span>Banca de hoje ({currency})</span>
            <input type="number" inputMode="decimal" min={0} value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          <button type="button" className="primary-button" disabled={!(Number(value) > 0)} onClick={() => onOpen(Number(value))}>Abrir a sessão</button>
        </>
      )}
    </section>
  );
}
