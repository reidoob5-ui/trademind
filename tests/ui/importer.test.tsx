import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Importer from "../../src/screens/Importer";
import type { Profile } from "../../shared/types";

afterEach(cleanup);

const profile: Profile = { strategy: "price_action", indicators: "", setupRules: ["Tendência definida"], method: "fixed", currency: "USD", startingBalance: 100, riskPct: 2, payoutPct: 80, stopWins: 5, stopLosses: 1, sorosLevels: 2 };

describe("importação CSV", () => {
  it("revê as linhas e guarda operações sem exigir IA", async () => {
    const onSave = vi.fn();
    render(<Importer profile={profile} canUse={true} onSave={onSave} />);
    const file = new File(["data,time,stake,pnl\n2026-12-10,09:00,2,-1"], "history.csv", { type: "text/csv" });
    Object.defineProperty(file, "text", { value: async () => "data,time,stake,pnl\n2026-12-10,09:00,2,-1" });
    fireEvent.change(screen.getByLabelText("Escolher ficheiro CSV"), { target: { files: [file] } });

    await screen.findByText("2026-12-10");
    fireEvent.change(screen.getByLabelText(/Banca antes da primeira data/), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar operações no diário" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const days = onSave.mock.calls[0][0];
    expect(days).toHaveLength(1);
    expect(days[0].session.entries[0]).toMatchObject({ pnl: -1, source: "csv" });
    expect(days[0].session.ended).toBe("stopped_by_trader");
  });
});
