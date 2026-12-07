import { useState } from "react";
import { FEELINGS, PROBES, PROBLEMS, evaluateCheckIn } from "../../shared/checkin";
import type { CheckInAnswers, CheckInResult, Feeling, ProblemAnswer, ProblemKey } from "../../shared/types";

type Draft = Partial<Omit<ProblemAnswer, "key">> & { key: ProblemKey };

function Choice<T extends string | number | boolean>({ question, options, value, onPick }: { question: string; options: [T, string][]; value: T | undefined; onPick: (v: T) => void }) {
  return (
    <fieldset className="question">
      <legend>{question}</legend>
      <div className="chips">
        {options.map(([v, label]) => (
          <button type="button" key={String(v)} aria-pressed={value === v} onClick={() => onPick(v)}>{label}</button>
        ))}
      </div>
    </fieldset>
  );
}

const entries = <K extends string>(o: Readonly<Record<K, string>>) => Object.entries(o) as [K, string][];

export default function CheckIn({ onDone }: { onDone: (r: CheckInResult, feeling: Feeling) => void }) {
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Partial<CheckInAnswers>>({});
  const [problems, setProblems] = useState<Draft[]>([]);
  const [none, setNone] = useState(false);
  const set = <K extends keyof CheckInAnswers>(k: K, v: CheckInAnswers[K]) => setA((c) => ({ ...c, [k]: v }));
  const update = (key: ProblemKey, patch: Partial<Draft>) => setProblems((c) => c.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const toggle = (key: ProblemKey) => {
    setNone(false);
    setProblems((c) => (c.some((p) => p.key === key) ? c.filter((p) => p.key !== key) : [...c, { key }]));
  };

  const complete = [
    a.sleep !== undefined && a.substance !== undefined && a.feeling !== undefined,
    (none || problems.length > 0) && problems.every((p) => p.presence !== undefined && p.ownership !== undefined && p.money !== undefined),
    !!(a.noSetup && a.firstLoss && a.capital && a.target),
  ];

  function next() {
    if (step < 2) return setStep(step + 1);
    const answers = { ...a, problems: problems as ProblemAnswer[] } as CheckInAnswers;
    onDone(evaluateCheckIn(answers), answers.feeling);
  }

  return (
    <section className="panel">
      <div className="section-kicker">CHECK-IN · {step + 1} DE 3</div>
      <h2>{["Primeiro, tu.", "O que anda na tua vida?", "Agora imagina a sessão."][step]}</h2>

      {step === 0 && (
        <>
          <Choice question="Quanto dormiste?" value={a.sleep} onPick={(v) => set("sleep", v)} options={[["under4", "Menos de 4h"], ["4to6", "4 a 6h"], ["over6", "Mais de 6h"]]} />
          <Choice question="Bebeste álcool ou usaste alguma substância que mexe contigo?" value={a.substance} onPick={(v) => set("substance", v)} options={[[false, "Não"], [true, "Sim"]]} />
          <Choice question="Qual destas palavras está mais perto de ti agora?" value={a.feeling} onPick={(v) => set("feeling", v)} options={entries(FEELINGS)} />
        </>
      )}

      {step === 1 && (
        <>
          <p className="helper">Existe alguma situação neste momento? Marca o que existe, mesmo que aches que não te afeta.</p>
          <div className="chips">
            {entries(PROBLEMS).map(([k, label]) => (
              <button type="button" key={k} aria-pressed={problems.some((p) => p.key === k)} onClick={() => toggle(k)}>{label}</button>
            ))}
            <button type="button" aria-pressed={none} onClick={() => { setNone(true); setProblems([]); }}>Nada em particular</button>
          </div>
          {problems.map((p) => (
            <div className="deeper" key={p.key}>
              <h3>{PROBLEMS[p.key]}</h3>
              <Choice question="Desde que acordaste, pensaste nisso?" value={p.presence} onPick={(v) => update(p.key, { presence: v })} options={[[0, "Quase não"], [1, "Vai e volta"], [2, "Não me sai da cabeça"]]} />
              <Choice question="Isso é contigo?" value={p.ownership} onPick={(v) => update(p.key, { ownership: v })} options={[[0, "É com outros"], [1, "Em parte"], [2, "Sou eu que tenho de resolver"]]} />
              <Choice question="Para resolver, é preciso dinheiro?" value={p.money} onPick={(v) => update(p.key, { money: v })} options={[["none", "Não"], ["later", "Sim, sem pressa"], ["urgent", "Sim, com urgência"]]} />
            </div>
          ))}
        </>
      )}

      {step === 2 &&
        (["noSetup", "firstLoss", "capital", "target"] as const).map((k) => (
          <Choice key={k} question={PROBES[k].question} value={a[k]} onPick={(v) => set(k, v as never)} options={entries<string>(PROBES[k].options) as [NonNullable<CheckInAnswers[typeof k]>, string][]} />
        ))}

      <button type="button" className="primary-button" disabled={!complete[step]} onClick={next}>{step < 2 ? "Continuar" : "Ver se posso operar"}</button>
      {step > 0 && <button type="button" className="link-button" onClick={() => setStep(step - 1)}>Voltar</button>}
      <p className="privacy-note">Responde a verdade. Ninguém te está a julgar, e as respostas detalhadas não são guardadas.</p>
    </section>
  );
}
