import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSession } from "../../shared/management";
import type { Profile } from "../../shared/types";
import Night, { NightPreview } from "../../src/screens/Night";
import SessionScreen from "../../src/screens/Session";
import type { Day } from "../../src/storage";

afterEach(cleanup);

const profile: Profile = { mode: "binary", strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "USD", startingBalance: 1000, riskPct: 2, payoutPct: 80, stopWins: 5, stopLosses: 3, sorosLevels: 2 };
const wait = { timeout: 15_000 };
const sky = () => screen.findByRole("img", { name: /possíveis|resultados que tu/ }, wait);

describe("noite 1001", () => {
  it("nas binárias simula a 85% com a banca do plano e só avisa sobre recuperar na vista do mês", async () => {
    render(<Night profile={profile} days={[]} bank={[]} />);
    expect(screen.getAllByText(/payout de 85%/).length).toBeGreaterThan(0);
    expect((screen.getByLabelText("Banca (USD)") as HTMLInputElement).value).toBe("1000");
    expect(screen.getByText(/mais de 54,1% só para não perder/)).toBeTruthy();
    expect((await sky()).querySelectorAll("circle")).toHaveLength(1001);
    expect(screen.queryByText(/recuperar cada loss/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Um mês/ }));
    expect(await screen.findByText(/recuperar cada loss/, {}, wait)).toBeTruthy();
  }, 30_000);

  it("no forex usa o alvo do trader e começa pela sorte desse alvo", async () => {
    render(<Night profile={{ ...profile, mode: "forex", payoutPct: 200, riskPct: 1 }} days={[]} bank={[]} />);
    expect(screen.getByText("Acerto simulado: 33,3%")).toBeTruthy();
    expect(screen.getByText(/alvo médio de 200% do risco, precisas de acertar mais de 33,3%/)).toBeTruthy();
    expect(await sky()).toBeTruthy();
  }, 30_000);

  it("mexer no acerto é assinalado como «e se» e dá para voltar", () => {
    render(<Night profile={profile} days={[]} bank={[]} />);
    fireEvent.change(screen.getByRole("slider", { name: "Taxa de acerto da simulação" }), { target: { value: "70" } });
    expect(screen.getByText(/uma hipótese que escolheste/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar à base" }));
    expect(screen.getByText("Acerto simulado: 50%")).toBeTruthy();
  });

  it("explica que a amostra curta usa uma hipótese e grava um compromisso de processo", () => {
    const onCommitment = vi.fn();
    render(<Night profile={profile} days={[]} bank={[]} today="2026-12-11" onCommitment={onCommitment} />);
    expect(screen.getByText(/Ainda não usa o teu acerto/)).toBeTruthy();
    expect(screen.getByText(/hipótese de referência, não como resultado teu/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Assumir este compromisso" }));
    expect(onCommitment).toHaveBeenCalledWith("Tendência definida");
  });

  it("antes de abrir só acende o céu quando há banca, e diz que a sessão usa o payout escrito", async () => {
    const view = render(<NightPreview profile={profile} days={[]} balance={0} payout={0} cautious={false} />);
    fireEvent.click(screen.getByRole("button", { name: /mil noites antes de abrir/ }));
    expect(screen.getByText(/Escreve a banca de agora/)).toBeTruthy();
    view.rerender(<NightPreview profile={profile} days={[]} balance={500} payout={80} cautious />);
    expect(await sky()).toBeTruthy();
    expect(screen.getByText(/a sessão usa os 80% que escreveste/)).toBeTruthy();
    expect(screen.getByText(/metade do valor e um só loss/)).toBeTruthy();
  }, 30_000);

  it("não oferece o céu quando a app fechou a sessão para proteger", () => {
    const session = { ...createSession(profile, false), ended: "protected" as const };
    render(<SessionScreen day={{ date: "2026-12-11", feeling: "calm", session, askMood: false, cooldownUntil: 0, followedPlan: null, startedAt: 1, note: "" }} ai={false} letter="" onChange={() => undefined} />);
    expect(screen.queryByRole("button", { name: /entre as mil|céu agora/ })).toBeNull();
  });

  it("na sessão apaga as luzes que já não podem acontecer e lembra o valor de parar agora", async () => {
    function Harness() {
      const [day, setDay] = useState<Day>({ date: "2026-12-11", feeling: "calm", session: createSession({ ...profile, payoutPct: 85 }, false), askMood: false, cooldownUntil: 0, followedPlan: null, startedAt: 1, note: "" });
      return <SessionScreen day={day} ai={false} letter="" onChange={setDay} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "LOSS" }));
    fireEvent.click(screen.getByRole("button", { name: /Ver o meu céu agora/ }));
    expect(await screen.findByText(/luzes tiveram os mesmos resultados que tu/, {}, wait)).toBeTruthy();
    expect(screen.getByText(/Se parares agora, ficas com/).textContent).toContain("980");
    expect((await sky()).querySelectorAll("circle.gone").length).toBeGreaterThan(300);
  }, 30_000);
});
