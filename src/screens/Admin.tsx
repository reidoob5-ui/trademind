import { useEffect, useMemo, useState } from "react";
import { PLANS, type PlanId } from "../../shared/plans";
import { api } from "../useAccess";

interface Pay { plan: string; amount: number; currency: string; status: string; created_at: string }
interface U { id: string; email: string; createdAt: string | null; lastSignIn: string | null; blocked: boolean; state: string; tier: PlanId | null; until: number | null; provider: string | null; aiToday: number; payments: Pay[] }

const STATE: Record<string, string> = { paid: "Pago", trial: "Em teste", expired: "Sem plano", admin: "Admin", open: "Aberto" };
const day = (iso: string | number | null) => (iso ? new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" }) : "—");
const planName = (id: PlanId | null) => PLANS.find((p) => p.id === id)?.name ?? "—";

/** Painel de admin: só dados da conta. O diário, as emoções e o plano de trading nunca passam por aqui. */
export default function Admin() {
  const [users, setUsers] = useState<U[] | null>(null);
  const [enforcing, setEnforcing] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [plan, setPlan] = useState<PlanId>("professional");
  const [days, setDays] = useState(30);

  const load = async () => {
    const r = await api("/api/admin", { action: "list" });
    if (!r.ok) return setMessage("Não consegui carregar os utilizadores.");
    setUsers(r.json.users as U[]);
    setEnforcing(r.json.enforcing === true);
  };
  useEffect(() => { void load(); }, []);

  const shown = useMemo(() => (users ?? []).filter((u) => u.email.toLowerCase().includes(search.trim().toLowerCase())), [users, search]);
  const totals = useMemo(() => ({ all: users?.length ?? 0, paid: users?.filter((u) => u.state === "paid").length ?? 0, trial: users?.filter((u) => u.state === "trial").length ?? 0 }), [users]);

  async function act(u: U, body: object, done: string, confirm?: string) {
    if (confirm && !window.confirm(confirm)) return;
    const r = await api("/api/admin", { userId: u.id, ...body });
    setMessage(r.ok ? done : "Não consegui fazer isso. Tenta de novo.");
    if (r.ok) void load();
  }

  return (
    <section className="panel admin">
      <div className="section-kicker">ADMIN</div>
      <h2>Utilizadores</h2>
      <p className="small">{totals.all} contas · {totals.paid} com plano pago · {totals.trial} em teste. Só vês dados da conta: o diário e as emoções de cada trader ficam privados.</p>
      {!enforcing && <p className="notice risk">Os planos ainda não estão a ser aplicados: todos têm acesso a tudo. Para ligar, define <b>VITE_ENFORCE_PLANS=1</b> na Vercel.</p>}
      <label className="field"><span>Procurar por email</span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <div className="chips" role="group" aria-label="Plano a dar">
        {PLANS.map((p) => <button key={p.id} type="button" aria-pressed={plan === p.id} onClick={() => setPlan(p.id)}>{p.name}</button>)}
      </div>
      <label className="field"><span>Dias a oferecer: {days}</span><input type="range" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
      {message && <p className="notice" role="status">{message}</p>}
      {!users ? <p className="small">A carregar…</p> : shown.map((u) => (
        <article key={u.id} className="admin-user">
          <h3>{u.email || "(sem email)"}{u.blocked && <small> · bloqueada</small>}</h3>
          <p className="small">{STATE[u.state] ?? u.state}{u.tier ? ` · ${planName(u.tier)}` : ""}{u.until ? ` até ${day(u.until)}` : ""}{u.provider ? ` · via ${u.provider}` : ""}</p>
          <p className="small">Criada em {day(u.createdAt)} · último acesso {day(u.lastSignIn)} · IA hoje: {u.aiToday}</p>
          {u.payments.length > 0 && <p className="small">Pagamentos: {u.payments.map((p) => `${new Intl.NumberFormat("pt-PT").format(p.amount)} ${p.currency} (${p.status === "paid" ? "pago" : p.status === "failed" ? "falhou" : "pendente"}, ${day(p.created_at)})`).join("; ")}</p>}
          <div className="chips">
            <button type="button" onClick={() => act(u, { action: "grant", plan, days }, `${days} dias de ${planName(plan)} dados a ${u.email}.`)}>Dar {days} dias de {planName(plan)}</button>
            {u.state === "paid" && <button type="button" onClick={() => act(u, { action: "revoke" }, "Plano retirado.", `Retirar o plano de ${u.email}?`)}>Retirar plano</button>}
            {u.blocked
              ? <button type="button" onClick={() => act(u, { action: "unblock" }, "Conta desbloqueada.")}>Desbloquear</button>
              : <button type="button" onClick={() => act(u, { action: "block" }, "Conta bloqueada.", `Bloquear ${u.email}? Deixa de conseguir entrar.`)}>Bloquear</button>}
          </div>
        </article>
      ))}
      <p className="fineprint">Cada ação fica registada (quem, o quê, a quem, quando).</p>
    </section>
  );
}
