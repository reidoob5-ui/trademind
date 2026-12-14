import { useEffect, useState, type ReactNode } from "react";
import { Brain } from "lucide-react";
import { CAUTION_REASONS, REASONS_DOWN, REASONS_UP, expectedBank, health, mentor, recentReloads, type BankReason } from "../shared/bank";
import { balanceOf, createSession, normalize, profileErrors } from "../shared/management";
import { MODES, modeOf } from "../shared/modes";
import type { CheckInResult } from "../shared/types";
import { checkInFlow } from "./flows/checkin";
import { setupFlow } from "./flows/setup";
import { choose } from "./flows/io";
import Chat from "./screens/Chat";
import Diary from "./screens/Diary";
import Importer from "./screens/Importer";
import Night, { NightPreview } from "./screens/Night";
import { rateFor } from "../shared/night";
import Progress from "./screens/Progress";
import SessionScreen from "./screens/Session";
import Pricing from "./Pricing";
import Checkout from "./Checkout";
import Locked from "./Locked";
import Admin from "./screens/Admin";
import { useAccess } from "./useAccess";
import { BASIC_HISTORY_DAYS, FEATURE_PLAN, can, expiringIn, type Feature } from "../shared/access";
import { pull, push } from "./sync";
import Brand from "./Brand";
import { EMPTY, RECHECK_HOURS, dateKey, dayId, load, save, storageKey, streak, tradingDay, type Data, type Day } from "./storage";
import Account from "./screens/Account";
import { shareSupportMessage } from "../shared/support";
import { current as windowNow, due, label, opening, scheduleAllowsTrading } from "../shared/schedule";
import Plan from "./screens/Plan";
import Talk from "./screens/Talk";
import { talkContext } from "../shared/talk";
import "./app.css";
import { LanguageSelect, useI18n } from "./i18n";

const TABS = { today: "today", night: "night", diary: "diary", progress: "progress", talk: "talk", import: "import", plan: "plan", account: "account", pricing: "pricing", admin: "admin" } as const;
/** Separador → funcionalidade que o plano tem de incluir. */
const NEEDS: Partial<Record<keyof typeof TABS, Feature>> = { night: "night", diary: "diary", progress: "progress", talk: "talk", import: "import", plan: "plan" };

export default function App({ userId, email, createdAt, onSignOut }: { userId?: string; email?: string; createdAt?: string; onSignOut: () => Promise<void> }) {
  const { t } = useI18n();
  const key = storageKey(userId);
  const { access, admin, refresh } = useAccess(userId, createdAt);
  const has = (f: Feature) => !access || can(access, f);
  // Sem plano ativo: só ficam abertos os Planos e a Conta & dados (exportar/apagar dados). Ao expirar, os Planos abrem sozinhos.
  const noPlan = !!access && access.state === "expired";
  const expiring = access ? expiringIn(access, Date.now()) : null;
  const [data, setData] = useState<Data>(() => load(key));
  const [tab, setTab] = useState<keyof typeof TABS>("today");
  const [editing, setEditing] = useState(false);
  const [startNext, setStartNext] = useState(false);
  const [alert, setAlert] = useState("");
  const [, setTick] = useState(0);
  useEffect(() => save(key, data), [key, data]);
  useEffect(() => { if (noPlan) setTab((t) => (t === "pricing" || t === "account" ? t : "pricing")); }, [noPlan]);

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
    const timer = setInterval(() => setTick((n) => n + 1), 5_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!synced || !data.profile?.windows?.length || data.planCreatedDate) return;
    setData((current) => current.planCreatedDate || !current.profile ? current : { ...current, planCreatedDate: dateKey() });
  }, [synced, data.profile?.windows?.length, data.planCreatedDate]);

  const sessionOpenNow = data.days.some((d) => !d.imported && !d.session.ended && tradingDay(d) === dateKey());
  const lockedNeed = (() => { const n = NEEDS[tab]; return n && !has(n) ? n : null; })();
  const todayLocked = !!access && !can(access, "today") && !sessionOpenNow;
  const sinceKey = dateKey(new Date(Date.now() - BASIC_HISTORY_DAYS * 86_400_000));
  const today = dateKey();
  const todays = data.days.filter((d) => !d.imported && tradingDay(d) === today);
  const current = todays[todays.length - 1];
  const sessionOpen = !!current && !current.session.ended;
  const limit = data.profile?.sessionsPerDay ?? 1;
  const dayStopped = todays.some((d) => ["stop_loss", "protected", "stopped_by_trader"].includes(d.session.ended ?? ""));
  const canStart = todays.length < limit && !dayStopped;
  const windows = data.profile?.windows;
  const outside = !scheduleAllowsTrading(windows, new Date());
  const blocked = outside && !sessionOpen;
  const planEditable = !!data.profile && (!windows?.length || !data.planCreatedDate || data.planCreatedDate === today);
  const check = data.check?.date === today ? data.check : null;
  const hours = check ? (Date.now() - check.at) / 3_600_000 : 0;
  const fresh = check && check.at > (current?.startedAt ?? 0) && hours < (check.result.verdict === "not_today" ? RECHECK_HOURS.notToday : RECHECK_HOURS.passed) ? check : null;
  const updateDay = (day: Day) => setData((c) => ({ ...c, days: c.days.map((d) => (dayId(d) === dayId(day) ? day : d)) }));

  // Lembrete: 10 minutos antes de cada horário (só com o site aberto) e sem insistir depois do stop.
  const remind = !!data.profile?.remind;
  useEffect(() => {
    if (!windows?.length || !remind || sessionOpen || !canStart) return;
    const tick = () => {
      const flag = (w: { start: string }) => `trademind.reminded.${userId ?? "guest"}.${dateKey()}.${w.start}`;
      const w = due(windows, new Date(), 10, (x) => {
        try {
          return localStorage.getItem(flag(x)) === "1";
        } catch {
          return false;
        }
      });
      if (!w) return;
      try {
        localStorage.setItem(flag(w), "1");
      } catch {
        /* sem armazenamento: avisa na mesma */
      }
      const text = `Chegou o teu horário das ${label(w)}. Faz o check-in antes de operar.`;
      setAlert(text);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("TradeMind", { body: text });
    };
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, [windows, remind, sessionOpen, canStart, userId]);

  /** Banca e retorno são sempre escritos pelo trader a cada sessão: a app nunca assume nenhum dos dois. */
  function openSession(balance: number, payout: number, reason?: BankReason): string {
    if (!data.profile || !fresh) return "";
    if (!scheduleAllowsTrading(data.profile.windows, new Date())) return data.profile.windows?.length
      ? "Fora do horário definido. A sessão só pode abrir dentro das janelas do teu plano."
      : "Define pelo menos um horário em «Meu plano» antes de abrir uma sessão.";
    const rules = normalize({ ...data.profile, startingBalance: balance, payoutPct: payout });
    const errors = profileErrors(rules);
    if (errors.length) return errors[0];
    const cautious = fresh.result.verdict === "caution" || (!!reason && CAUTION_REASONS.includes(reason));
    const session = createSession(rules, cautious);
    const day: Day = { date: dateKey(), n: todays.length + 1, feeling: fresh.feeling, session, askMood: false, cooldownUntil: 0, followedPlan: null, note: "", startedAt: Date.now() };
    setData((c) => ({ ...c, days: [...c.days, day], bank: reason && expected !== null ? [...c.bank, { at: Date.now(), from: expected, to: balance, reason }] : c.bank }));
    setStartNext(false);
    setAlert("");
    return "";
  }

  const real = data.days.filter((d) => !d.imported);
  const last = real[real.length - 1];
  const expected = expectedBank(real, data.bank);
  const bankHealth = health(real, data.bank);
  const days = streak(data.days);

  if (!synced) return <main className="shell"><nav className="topbar"><Brand /><LanguageSelect /></nav><section className="panel">{t("common.loading")}</section></main>;

  const saveProfile = (profile: Data["profile"]) => {
    if (data.profile?.windows?.length && data.planCreatedDate && data.planCreatedDate !== dateKey(new Date())) {
      setEditing(false);
      setTab("plan");
      setAlert("O primeiro dia terminou antes de guardares as alterações. O plano permanece bloqueado.");
      return;
    }
    setData((c) => ({ ...c, profile, profileAt: Date.now(), planCreatedDate: profile?.windows?.length ? c.planCreatedDate ?? dateKey() : null, cloud: !!userId }));
    setEditing(false);
    setTab("today");
  };
  const requestPlanEdit = () => {
    const nowDate = dateKey(new Date());
    const editable = !!data.profile && (!data.profile.windows?.length || !data.planCreatedDate || data.planCreatedDate === nowDate);
    if (editable && !dayStopped) setEditing(true);
  };
  const commitRule = (rule: string) => {
    const at = Date.now();
    setData((c) => ({ ...c, dailyCommitment: { date: dateKey(new Date(at)), rule, at } }));
  };
  const useAI = !!userId && data.ai;

  const setupChat = (
    <Chat
      key="setup"
      title="VAMOS MONTAR O TEU PLANO"
      run={async (io) => {
        const consent = await choose(io, userId
          ? "Antes de começar: aceitas que eu guarde o teu plano, check-ins e diário neste aparelho e na tua conta (até 90 dias)? Para conversares livremente, as mensagens passam por um serviço de IA externo (Groq). O mesmo vale para os prints do histórico que decidires importar: a imagem é lida pela IA e não fica guardada. Se usares o microfone, é o teu navegador que passa a voz a texto."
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
          <LanguageSelect />
          {days > 0 && <span>{days} {days === 1 ? "DIA" : "DIAS"} NO PLANO</span>}
          <button type="button" className="nav-button" onClick={onSignOut}>Sair</button>
        </div>
      </nav>
      {(data.profile || noPlan) && (
        <div className="tabs">
          {Object.entries(TABS).filter(([k]) => (k !== "admin" || admin) && (!noPlan || k === "pricing" || k === "account")).map(([k, label]) => {
            const need = NEEDS[k as keyof typeof TABS];
            return <button type="button" key={k} aria-current={tab === k} onClick={() => { setTab(k as keyof typeof TABS); setEditing(false); }}>{t(`tabs.${label}`)}{need && !has(need) && <small className="tab-need"> · {({ basic: "Básico", professional: "Pro", premium: "Premium" } as const)[FEATURE_PLAN[need]]}</small>}</button>;
          })}
        </div>
      )}

      {expiring !== null && !noPlan && (
        <div className="notice" role="status">
          <span>O teu plano acaba em {expiring} {expiring === 1 ? "dia" : "dias"}. Renova agora: os dias que restam somam-se aos 30 novos.</span>
          <button type="button" className="nav-button" onClick={() => setTab("pricing")}>Renovar</button>
        </div>
      )}
      {noPlan && (tab !== "account" || !data.profile) ? (
        <>
          <section className="panel"><div className="section-kicker">SEM PLANO ATIVO</div><h2>Ativa um plano para usar o TradeMind</h2><p className="lead">O teu plano e o teu diário continuam guardados. Os alertas de segurança e o SOS estão sempre disponíveis.</p></section>
          {userId && <Checkout userId={userId} email={email} onPaid={refresh} />}<Pricing />
        </>
      ) : !data.profile || editing ? (
        setupChat
      ) : lockedNeed ? (
        <Locked need={FEATURE_PLAN[lockedNeed]} access={access!} onPlans={() => setTab("pricing")} />
      ) : tab === "plan" ? (
        <Plan editable={planEditable} locked={dayStopped} profile={data.profile} onRedo={requestPlanEdit} onChange={(patch) => setData((c) => {
          const nowDate = dateKey(new Date());
          const editable = !!c.profile && (!c.profile.windows?.length || !c.planCreatedDate || c.planCreatedDate === nowDate);
          const stopped = c.days.some((day) => !day.imported && tradingDay(day) === nowDate && ["stop_loss", "protected", "stopped_by_trader"].includes(day.session.ended ?? ""));
          if (!c.profile || !editable || stopped) return c;
          const profile = { ...c.profile, ...patch };
          return { ...c, profile, profileAt: Date.now(), planCreatedDate: profile.windows?.length ? c.planCreatedDate ?? dateKey() : null };
        })} />
      ) : tab === "account" ? (
        <Account data={data} userId={userId} offline={offline} onChange={(patch) => setData((c) => ({ ...c, ...patch }))} onErase={() => setData({ ...EMPTY, erasedAt: Date.now() })} onDeleted={async () => {
          const wipe = () => { try { localStorage.removeItem(storageKey(userId)); } catch { /* sem armazenamento */ } };
          wipe();
          await onSignOut();
          wipe();
        }} />
      ) : tab === "night" ? (
        <Night profile={data.profile} days={data.days} bank={data.bank} duplo={has("duplo")} today={dateKey()} commitment={data.dailyCommitment} onCommitment={commitRule} />
      ) : tab === "diary" ? (
        <Diary days={has("progress") ? data.days : data.days.filter((d) => d.date >= sinceKey)} limited={!has("progress")} onErase={() => { setData({ ...EMPTY, erasedAt: Date.now() }); setTab("today"); }} />
      ) : tab === "progress" ? (
        <Progress checks={data.checks} days={data.days} bank={data.bank} letter={data.letter} onLetter={(letter) => setData((c) => ({ ...c, letter, letterAt: Date.now() }))} />
      ) : tab === "talk" ? (
        <Talk enabled={useAI} context={talkContext(data.profile, real, data.bank)} />
      ) : tab === "import" ? (
        <Importer profile={data.profile} canUse={useAI} onSave={(imported) => {
          const incoming = Array.isArray(imported) ? imported : [imported];
          const dates = new Set(incoming.map((day) => day.date));
          const collisions = data.days.some((day) => day.imported && dates.has(day.date));
          if (collisions && !window.confirm("Já há histórico importado nestas datas. Substituir esses registos?")) return;
          setData((current) => {
            const days = current.days.filter((day) => !day.imported || !dates.has(day.date));
            const additions = incoming.map((day) => ({ ...day, n: 100 + days.filter((old) => old.imported && old.date === day.date).length }));
            return { ...current, days: [...days, ...additions] };
          });
          setTab("diary");
        }} />
      ) : tab === "pricing" ? (
        <>{userId && <Checkout userId={userId} email={email} onPaid={refresh} />}<Pricing /></>
      ) : tab === "admin" && admin ? (
        <Admin />
      ) : todayLocked ? (
        <Locked need="basic" access={access!} onPlans={() => setTab("pricing")} />
      ) : current && (sessionOpen || !startNext || !canStart) ? (
        <>
          {sessionOpen && outside && <p className="notice risk">{windows?.length ? `Saíste do teu horário de trader (${windows.map(label).join(" e ")}).` : "Não há um horário definido no teu plano."} As entradas estão bloqueadas até estares numa janela válida.</p>}
          <SessionScreen key={dayId(current)} onDiary={() => setTab("diary")} history={data.days.filter((d) => dayId(d) !== dayId(current))} today={today} duplo={has("duplo")} day={current} ai={useAI} letter={data.letter} onChange={updateDay} rate={rateFor(data.days.filter((d) => dayId(d) !== dayId(current)), modeOf(current.session.rules), current.session.rules.payoutPct)} supportName={data.trustedContact?.name} onRequestSupport={data.trustedContact ? () => shareSupportMessage(data.trustedContact!.name) : undefined} dailyCommitment={data.dailyCommitment?.date === current.date ? data.dailyCommitment.rule : undefined} windows={windows ?? []} />
          {!sessionOpen && outside && (windows?.length ? <OutsideHours windows={windows} /> : <MissingSchedule />)}
          {!sessionOpen && canStart && <NextSession done={todays.length} limit={limit} next={windows?.length ? windowNow(windows, new Date()) : null} outside={outside} onStart={() => {
            if (!scheduleAllowsTrading(windows, new Date())) {
              setAlert(windows?.length ? "Fora do horário definido. O check-in só abre dentro das janelas do teu plano." : "Define pelo menos um horário em «Meu plano» antes de fazer o check-in.");
              return;
            }
            setStartNext(true);
          }} />}
          {!sessionOpen && !canStart && <p className="notice">{dayStopped ? "Hoje já chega. O novo dia começa à meia-noite (00:00)." : `Fizeste as ${limit} ${limit === 1 ? "sessão" : "sessões"} que combinaste para hoje. Amanhã voltamos.`}</p>}
        </>
      ) : blocked ? (
        windows?.length ? <OutsideHours windows={windows} /> : <MissingSchedule />
      ) : fresh ? (
        <Result key={fresh.at} mode={modeOf(data.profile)} result={fresh.result} note={fresh.note} last={last ? { balance: expected ?? balanceOf(last.session), payout: last.session.rules.payoutPct } : null} bank={bankHealth} reloads={recentReloads(data.bank)} canRedo={planEditable && !dayStopped} onRedo={requestPlanEdit} currency={data.profile.currency} onOpen={openSession} planStop={data.profile.stopLosses} preview={(balance, payout, cautious) => <NightPreview profile={data.profile!} days={data.days} balance={balance} payout={payout} cautious={cautious} today={today} commitment={data.dailyCommitment} onCommitment={commitRule} duplo={has("duplo")} />} />
      ) : (
        <Chat
          key={`check-${dateKey()}-${todays.length}`}
          title="CHECK-IN · SÓ UMA CONVERSA"
          run={(io) => checkInFlow(io, useAI, data.check)}
          onDone={({ result, feeling, note, answers }) => {
            if (!scheduleAllowsTrading(data.profile?.windows, new Date())) {
              setStartNext(false);
              setAlert(windows?.length ? "O horário terminou antes do check-in ser concluído. Não foi aberta uma sessão." : "Define pelo menos um horário em «Meu plano» antes de fazer o check-in.");
              return;
            }
            setData((c) => {
              const at = Date.now();
              const date = dateKey(new Date(at));
              return { ...c, check: { at, date, feeling, result, note, answers }, checks: [...c.checks, { at, date, feeling, verdict: result.verdict, areas: result.areas }] };
            });
          }}
        />
      )}

      {alert && (
        <p className="notice reminder" role="alert">
          {alert} <button type="button" className="link-button" onClick={() => { setAlert(""); setTab("today"); setEditing(false); }}>Abrir</button> <button type="button" className="link-button" onClick={() => setAlert("")}>Fechar</button>
        </p>
      )}

      {offline && <p className="small" role="status">Sem sincronização agora: os dados estão guardados só neste aparelho.</p>}

      <footer>
        <div className="footer-brand"><Brain size={16} /> TRADEMIND</div>
        <span>Não é broker, não dá sinais e não promete lucro.</span>
      </footer>
    </main>
  );
}

function OutsideHours({ windows }: { windows: NonNullable<Data["profile"]>["windows"] & object }) {
  const next = opening(windows, new Date());
  return (
    <section className="panel">
      <div className="section-kicker">FORA DO TEU HORÁRIO</div>
      <h2>O teu dia de trader ainda não começou</h2>
      <p className="lead">Combinaste operar só {windows.map(label).join(" e ")}. Fora desses horários não faço check-in nem abro sessões: é assim que o plano te protege.{next ? ` ${next.tomorrow ? "O próximo horário é amanhã" : "O próximo horário é hoje"}, das ${label(next.window)}.` : ""}</p>
      <p className="small">Enquanto esperas podes rever o Diário, a Evolução, a Noite 1001 ou conversar. Para mudar os horários, vai a «Meu plano».</p>
    </section>
  );
}

function MissingSchedule() {
  return (
    <section className="panel">
      <div className="section-kicker">NEGOCIAÇÃO BLOQUEADA</div>
      <h2>Define primeiro o teu horário</h2>
      <p className="lead">Não há janelas de negociação no teu plano. O TradeMind não permite fazer check-in nem abrir sessões até definires pelo menos um horário.</p>
      <p className="small">Vai a «Meu plano» para concluir a configuração. Quando definires o primeiro horário, começa o teu primeiro dia de plano.</p>
    </section>
  );
}

function NextSession({ done, limit, next, outside, onStart }: { done: number; limit: number; next: ReturnType<typeof windowNow>; outside: boolean; onStart: () => void }) {
  return (
    <section className="panel">
      <p className="lead">Sessão {done} de {limit} fechada.{next ? ` ${next.active ? "Estás dentro do horário" : "O próximo horário é"} das ${label(next.window)}.` : ""}</p>
      <button type="button" className="primary-button" disabled={outside} onClick={onStart}>{outside ? "Fora do teu horário" : "Fazer o check-in da próxima sessão"}</button>
    </section>
  );
}

function Result({ mode, result, note, last, bank, reloads, canRedo, onRedo, currency, onOpen, preview, planStop }: { planStop: number; mode: "binary" | "forex"; result: CheckInResult; note?: string; last: { balance: number; payout: number } | null; bank: ReturnType<typeof health>; reloads: number; canRedo: boolean; onRedo: () => void; currency: string; onOpen: (balance: number, payout: number, reason?: BankReason) => string; preview: (balance: number, payout: number, cautious: boolean) => ReactNode }) {
  const [value, setValue] = useState("");
  const [payout, setPayout] = useState("");
  const [error, setError] = useState("");
  const [reason, setReason] = useState<BankReason | null>(null);
  const [asking, setAsking] = useState(false);
  const changed = last !== null && Number(value) > 0 && Math.abs(Number(value) - last.balance) > 0.009;
  const options = Number(value) < (last?.balance ?? 0) ? REASONS_DOWN : REASONS_UP;
  return (
    <section className={`panel verdict ${result.verdict}`}>
      <div className="section-kicker">RESULTADO DO CHECK-IN</div>
      <h2>{result.label}</h2>
      <p className="lead">{result.message}</p>
      {note && <p className="small">Reparei: {note} (é só uma observação, não muda o veredicto)</p>}
      {result.reasons.length > 0 && <ul className="rules">{result.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      {result.needsSupport && (
        <p className="notice">Mano, não carregues isso sozinho. Fala hoje com alguém de confiança ou com um profissional de saúde. Se sentes que podes fazer mal a ti próprio, vai já a um hospital ou pede a alguém que fique contigo.</p>
      )}
      {result.verdict === "not_today" ? (
        <p className="notice">Podes voltar a fazer o check-in daqui a {RECHECK_HOURS.notToday} horas. Vai comer, descansar ou falar com alguém.</p>
      ) : (
        <>
          {bank && bank.level !== "ok" && (
            <div className={`notice bank-${bank.level}`} role="status">
              <p>{bank.message}</p>
              {bank.level === "broke" && canRedo && <button type="button" className="link-button" onClick={onRedo}>Refazer o plano a conversar</button>}
            </div>
          )}
          {last && <p className="small">Pela tua última sessão, a tua banca é de <b>{last.balance} {currency}</b>. Escreve tu o valor de agora; se for diferente, eu pergunto porquê.</p>}
          <p className="small">Escreve tu a banca e o retorno desta sessão. Assim a app nunca calcula entradas e lucros com um valor que já mudou.</p>
          <label className="field">
            <span>Banca de agora ({currency})</span>
            <input type="number" inputMode="decimal" min={0} value={value} onChange={(e) => { setValue(e.target.value); setAsking(false); setReason(null); }} />
          </label>
          <label className="field">
            <span>{MODES[mode].payoutLabel}</span>
            <input type="number" inputMode="decimal" min={0} value={payout} onChange={(e) => setPayout(e.target.value)} />
          </label>
          {last && <button type="button" className="link-button" onClick={() => { setValue(String(last.balance)); setPayout(String(last.payout)); }}>Usar os da última sessão: {last.balance} {currency} e {last.payout}%</button>}
          {(result.verdict === "caution" || (!!reason && CAUTION_REASONS.includes(reason))) && (
            <p className="notice" role="status">Hoje vais com travão: a entrada fica a metade e a sessão fecha no 1.º loss{planStop > 1 ? `, em vez dos ${planStop} que definiste no plano` : ""}. Só vale para esta sessão.</p>
          )}
          {preview(Number(value), Number(payout), result.verdict === "caution" || (!!reason && CAUTION_REASONS.includes(reason)))}
          {error && <p className="error" role="alert">{error}</p>}
          {asking && changed && (
            <div className="companion">
              <p className="bot">Mano, a banca que tenho guardada é {last?.balance} {currency} e tu escreveste {value}. O que aconteceu?</p>
              <div className="chips">
                {options.map((o) => <button type="button" key={o.value} aria-pressed={reason === o.value} onClick={() => setReason(o.value)}>{o.label}</button>)}
              </div>
              {reason && <p className="bot">{mentor(reason, reason === "reload_after_loss" ? reloads + 1 : 0)}</p>}
            </div>
          )}
          <button
            type="button"
            className="primary-button"
            disabled={!(Number(value) > 0 && Number(payout) > 0) || (asking && changed && !reason)}
            onClick={() => {
              if (changed && !reason) return setAsking(true);
              setError(onOpen(Number(value), Number(payout), changed ? reason ?? undefined : undefined));
            }}
          >
            {asking && reason && CAUTION_REASONS.includes(reason) ? "Assumo o controlo e sigo o plano" : "Abrir a sessão"}
          </button>
        </>
      )}
    </section>
  );
}
