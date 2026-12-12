import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSession } from "../../shared/management";
import type { Profile } from "../../shared/types";
import SessionScreen from "../../src/screens/Session";
import type { Day } from "../../src/storage";

afterEach(cleanup);

const profile: Profile = { mode: "forex", strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "USD", startingBalance: 1000, riskPct: 1, payoutPct: 200, stopWins: 0, stopLosses: 5, sorosLevels: 2 };
const newDay = (): Day => ({ date: "2026-12-09", feeling: "calm", session: createSession(profile, false), askMood: false, cooldownUntil: 0, followedPlan: null, startedAt: 1, note: "" });

/** Pequeno contentor que guarda o estado como a App faz. */
function Harness({ first }: { first: Day }) {
  const [day, setDay] = useState(first);
  return <SessionScreen day={day} ai={false} letter="" onChange={setDay} />;
}

describe("ecrã de sessão", () => {
  it("mostra o valor da próxima entrada e os botões WIN e LOSS", () => {
    render(<Harness first={newDay()} />);
    expect(screen.getByText(/valor da próxima entrada/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "WIN" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "LOSS" })).toBeTruthy();
  });

  it("depois de um loss pergunta só como te sentes, com poucas opções e «Agora não»", () => {
    render(<Harness first={newDay()} />);
    fireEvent.click(screen.getByRole("button", { name: "LOSS" }));
    expect(screen.getByText(/Como te sentes agora/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Quero recuperar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Imparável" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    expect(screen.queryByText(/Como te sentes agora/)).toBeNull();
  });

  it("depois de um win não faz pergunta nenhuma", () => {
    render(<Harness first={newDay()} />);
    fireEvent.click(screen.getByRole("button", { name: "WIN" }));
    expect(screen.queryByText(/Como te sentes agora/)).toBeNull();
  });

  it("alerta de perigo quando o valor sobe logo depois de um loss", () => {
    render(<Harness first={newDay()} />);
    fireEvent.click(screen.getByRole("button", { name: "LOSS" }));
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    fireEvent.click(screen.getByText(/Entrei com outro valor/));
    fireEvent.change(screen.getByLabelText(/Valor que usei/), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: "LOSS" }));
    expect(screen.getAllByRole("alert").some((a) => /martingale/.test(a.textContent ?? ""))).toBe(true);
  });

  it("não cria alertas quando respeita o plano", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<Harness first={newDay()} />);
    fireEvent.click(screen.getByRole("button", { name: "WIN" }));
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
  });

  it("bloqueia entradas quando não existe uma janela de negociação ativa", () => {
    const onChange = vi.fn();
    render(<SessionScreen day={newDay()} ai={false} letter="" onChange={onChange} windows={[]} />);
    expect(screen.getByText(/Janela de negociação encerrada/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "WIN" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "WIN" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("só abre o pedido de apoio depois do trader tocar no botão", async () => {
    const onRequestSupport = vi.fn(async () => "shared" as const);
    const day = newDay();
    day.session.ended = "stop_loss";
    render(<SessionScreen day={day} ai={false} letter="" onChange={() => undefined} supportName="Rosa" onRequestSupport={onRequestSupport} />);

    expect(onRequestSupport).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedir apoio a Rosa" }));
    await waitFor(() => expect(onRequestSupport).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("status")).toBeTruthy();
  });
});
