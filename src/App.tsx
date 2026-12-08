import { useEffect, useState } from "react";
import { Brain } from "lucide-react";
import { balanceOf, createSession } from "../shared/management";
import type { CheckInResult } from "../shared/types";
import CheckIn from "./screens/CheckIn";
import Diary from "./screens/Diary";
import Progress from "./screens/Progress";
import ProfileForm from "./screens/ProfileForm";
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
    const day: Day = { date: dateKey(), feeling: fresh.feeling, session, entryOpen: false, cooldownUntil: 0, followedPlan: null, note: "", startedAt: Date.now() };
    setData((c) => ({ ...c, days: [...c.days.filter((d) => d.date !== day.date), day] }));
  }

  const last = data.days[data.days.length - 1];
  const days = streak(data.days);

  if (!synced) return <main className="shell"><nav className="topbar"><Brand /></nav><section className="panel">A carregar os teus dados...</section></main>;

  const saveProfile = (profile: Data["profile"]) => setData((c) => ({ ...c, profile, profileAt: Date.now(), cloud: !!userId }));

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
            <button type="button" key={k} aria-current={tab === k} onClick={() => setTab(k as keyof typeof TABS)}>{label}</button>
          ))}
        </div>
      )}

      {!data.profile ? (
        <ProfileForm initial={null} account={!!userId} consented={false} onSave={saveProfile} />
      ) : tab === "plan" ? (
        <ProfileForm initial={data.profile} account={!!userId} consented={!userId || data.cloud} onSave={(profile) => { saveProfile(profile); setTab("today"); }} />
      ) : tab === "diary" ? (
        <Diary days={data.days} onErase={() => { setData({ ...EMPTY, erasedAt: Date.now() }); setTab("today"); }} />
      ) : tab === "progress" ? (
        <Progress checks={data.checks} days={data.days} />
      ) : tab === "pricing" ? (
        <Pricing />
      ) : today ? (
        <SessionScreen day={today} onChange={updateDay} />
      ) : fresh ? (
        <Result key={fresh.at} result={fresh.result} balance={last ? balanceOf(last.session) : data.profile.startingBalance} currency={data.profile.currency} onOpen={openSession} />
      ) : (
        <CheckIn onDone={(result, feeling) => setData((c) => {
          const at = Date.now();
          const date = dateKey();
          return { ...c, check: { at, date, feeling, result }, checks: [...c.checks, { at, date, feeling, verdict: result.verdict, areas: result.areas }] };
        })} />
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
