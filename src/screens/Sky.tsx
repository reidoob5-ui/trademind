import { Fragment, useEffect, useState, type ReactNode } from "react";
import { locale, t } from "../i18n";
import { NIGHTS, type Light, type Summary } from "../../shared/night";
import "../night.css";

const COLS = 40;
/** Pequeno desvio fixo por luz, para parecer um céu e não uma grelha. */
const jitter = (i: number, k: number) => {
  const x = Math.sin((i + 1) * k) * 43758.5453;
  return (x - Math.floor(x) - 0.5) * 6;
};
const STARS = Array.from({ length: NIGHTS }, (_, i) => ({ x: (i % COLS) * 10 + 5 + jitter(i, 12.9898), y: Math.floor(i / COLS) * 10 + 5 + jitter(i, 78.233) }));

export const money = (n: number, currency: string) => new Intl.NumberFormat(locale(), { style: "currency", currency }).format(n);
export const pct = (n: number) => `${String(Math.round(n * 10) / 10).replace(".", ",")}%`;
/** Traduz `chave` e põe a negrito o que vem entre <b>…</b> (os placeholders `{x}` entram como texto). */
export const rich = (key: string, vars?: Record<string, string | number>): ReactNode =>
  t(key, vars)
    .split(/(<b>.*?<\/b>)/)
    .map((part, i) => (part.startsWith("<b>") && part.endsWith("</b>") ? <b key={i}>{part.slice(3, -4)}</b> : <Fragment key={i}>{part}</Fragment>));

/** Parte das mil. Nunca arredonda um caso raro para 0% nem um quase certo para 100%. */
export const share = (count: number, total: number) => {
  const v = total ? (count / total) * 100 : 0;
  return count > 0 && v < 1 ? "<1%" : count < total && v > 99 ? ">99%" : `${Math.round(v)}%`;
};

/**
 * Calcula as mil luzes aos bocados, para o telemóvel não prender e o céu ir mudando à vista.
 * `ready` só fica verdadeiro quando as mil são das regras atuais.
 */
export function useLights<T>(make: ((light: number) => T) | null): { lights: T[]; ready: boolean } {
  const [state, setState] = useState<{ make: unknown; lights: T[]; done: number }>({ make: null, lights: [], done: 0 });
  useEffect(() => {
    if (!make) return;
    const next: T[] = [];
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const until = performance.now() + 24;
      do {
        next.push(make(next.length));
      } while (next.length < NIGHTS && performance.now() < until);
      setState((old) => ({ make, lights: next.concat(old.lights.slice(next.length)), done: next.length }));
      if (next.length < NIGHTS) timer = setTimeout(step, 0);
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [make]);
  return { lights: make ? state.lights : [], ready: !!make && state.make === make && state.done === NIGHTS };
}

export function Sky({ lights, faded, own, label }: { lights: { light: Light }[]; faded?: boolean[]; own: Light | "waiting"; label: string }) {
  return (
    <div className="sky-scene">
      <svg className="sky" viewBox="0 0 400 278" role="img" aria-label={label}>
        {STARS.map((star, i) => {
          const kind = lights[i]?.light ?? "none";
          const sparkle = i % 29 === 0;
          return <circle key={i} cx={star.x} cy={star.y} r={kind === "broke" ? 2.8 : 2.4} className={`star ${kind}${sparkle ? " sparkle" : ""}${faded?.[i] ? " gone" : ""}`} style={sparkle ? { animationDelay: `${-(i % 7) * 0.63}s` } : undefined} />;
        })}
        <circle cx="150" cy="265" r="6" className={`star own ${own}`} />
        <text x="163" y="269" className="own-label">{t("a 1001.ª é a tua")}</text>
      </svg>
      <p className="sky-legend">
        <span><i />{t("acaba a ganhar")}</span>
        <span><i className="down" />{t("acaba a perder")}</span>
        <span><i className="broke" />{t("banca quebrada")}</span>
      </p>
    </div>
  );
}

export function Counts({ summary: s, currency }: { summary: Summary | null; currency: string }) {
  return (
    <div className="stats">
      <div><span>{t("Acabam a ganhar")}</span><b className="pos">{s ? share(s.up, s.total) : "…"}</b><small className="stat-count">{s ? t("{n} de {total} cenários", { n: s.up, total: s.total }) : t("a simular…")}</small></div>
      <div><span>{t("Acabam a perder")}</span><b className="neg">{s ? share(s.down, s.total) : "…"}</b><small className="stat-count">{s ? t("{n} de {total} cenários", { n: s.down, total: s.total }) : t("a simular…")}</small></div>
      <div><span>{t("Banca quebrada")}</span><b>{s ? share(s.broke, s.total) : "…"}</b><small className="stat-count">{s ? t("{n} de {total} cenários", { n: s.broke, total: s.total }) : t("a simular…")}</small></div>
      <div><span>{t("Banca típica no fim")}</span><b>{s ? money(s.median, currency) : "…"}</b><small className="stat-count">{s ? t("mediana de {total} cenários", { total: s.total }) : t("a simular…")}</small></div>
    </div>
  );
}
