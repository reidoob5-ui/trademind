import { dayId, type Data, type Day } from "./storage";

const better = (a: Day, b: Day) => {
  if (a.session.entries.length !== b.session.entries.length) return a.session.entries.length > b.session.entries.length ? a : b;
  if (!!a.session.ended !== !!b.session.ended) return a.session.ended ? a : b;
  return a;
};

/**
 * Junta a cópia deste aparelho com a da conta, sem perder sessões nem destrancar um stop.
 * `local` ganha nos empates. Tudo o que é anterior ao último «apagar tudo» desaparece.
 */
export function merge(local: Data, remote: Data): Data {
  const erasedAt = Math.max(local.erasedAt, remote.erasedAt);
  const alive = (d: Data): Data =>
    d.erasedAt >= erasedAt ? d : { ...d, cloud: false, profile: null, profileAt: 0, planCreatedDate: null, ai: false, letter: "", letterAt: 0, check: null, days: d.days.filter((x) => x.startedAt > erasedAt), checks: d.checks.filter((x) => x.at > erasedAt), bank: d.bank.filter((x) => x.at > erasedAt), historyDays: 90, historyRetentionAt: 0, trustedContact: null, trustedContactAt: 0, dailyCommitment: null };
  const a = alive(local);
  const b = alive(remote);

  const days = new Map(b.days.map((d) => [dayId(d), d]));
  for (const d of a.days) days.set(dayId(d), days.has(dayId(d)) ? better(d, days.get(dayId(d))!) : d);
  const checks = new Map([...b.checks, ...a.checks].map((c) => [c.at, c]));
  const newestProfile = b.profileAt > a.profileAt ? b : a;
  const newestRetention = b.historyRetentionAt > a.historyRetentionAt ? b : a;
  const newestContact = b.trustedContactAt > a.trustedContactAt ? b : a;
  const newestCommitment = (b.dailyCommitment?.at ?? 0) > (a.dailyCommitment?.at ?? 0) ? b : a;
  const planCreatedDate = [a.planCreatedDate, b.planCreatedDate].filter((date): date is string => !!date).sort()[0] ?? null;

  return {
    erasedAt,
    cloud: a.cloud || b.cloud,
    profile: newestProfile.profile,
    profileAt: newestProfile.profileAt,
    planCreatedDate,
    ai: newestProfile.ai,
    letter: b.letterAt > a.letterAt ? b.letter : a.letter,
    letterAt: Math.max(a.letterAt, b.letterAt),
    historyDays: newestRetention.historyDays,
    historyRetentionAt: Math.max(a.historyRetentionAt, b.historyRetentionAt),
    trustedContact: newestContact.trustedContact,
    trustedContactAt: Math.max(a.trustedContactAt, b.trustedContactAt),
    dailyCommitment: newestCommitment.dailyCommitment,
    bank: [...new Map([...b.bank, ...a.bank].map((e) => [e.at, e])).values()].sort((x, y) => x.at - y.at),
    check: (b.check?.at ?? 0) > (a.check?.at ?? 0) ? b.check : a.check,
    days: [...days.values()].sort((x, y) => dayId(x).localeCompare(dayId(y))),
    checks: [...checks.values()].sort((x, y) => x.at - y.at),
  };
}
