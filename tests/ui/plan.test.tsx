import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "../../shared/types";
import Plan from "../../src/screens/Plan";

afterEach(cleanup);

const profile: Profile = {
  mode: "forex",
  strategy: "price_action",
  indicators: "",
  setupRules: ["Respeitar o stop definido"],
  method: "fixed",
  currency: "USD",
  startingBalance: 1000,
  riskPct: 1,
  payoutPct: 200,
  stopWins: 0,
  stopLosses: 3,
  sorosLevels: 0,
  windows: [{ start: "14:00", end: "16:00" }],
  sessionsPerDay: 1,
};

describe("plano permanente", () => {
  it("torna as regras e os controlos de edição indisponíveis após o primeiro dia", () => {
    const onChange = vi.fn();
    const onRedo = vi.fn();
    render(<Plan profile={profile} editable={false} locked={false} onChange={onChange} onRedo={onRedo} />);

    expect(screen.getByText(/estão bloqueadas permanentemente/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mudar a conversar" })).toBeNull();
    const modeButtons = screen.getAllByRole("button", { name: /Forex|Binárias/ });
    expect(modeButtons.every((button) => button.hasAttribute("disabled"))).toBe(true);
    expect(screen.getByRole("button", { name: "Tirar 14:00 às 16:00" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(onRedo).not.toHaveBeenCalled();
  });
});
