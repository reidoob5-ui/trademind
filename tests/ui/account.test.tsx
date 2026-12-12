import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Account from "../../src/screens/Account";
import { EMPTY } from "../../src/storage";

afterEach(cleanup);

describe("conta e dados", () => {
  it("permite optar pela retenção anual e guardar pessoa de confiança com consentimento", () => {
    const onChange = vi.fn();
    render(<Account data={{ ...EMPTY, cloud: true }} userId="user-1" offline={false} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "1 ano" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ historyDays: 365 }));

    fireEvent.change(screen.getByLabelText("Nome da pessoa"), { target: { value: "Rosa" } });
    fireEvent.click(screen.getByLabelText(/Esta pessoa concordou/));
    fireEvent.click(screen.getByRole("button", { name: "Guardar pessoa de confiança" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
      trustedContact: expect.objectContaining({ name: "Rosa" }),
    }));
  });

  it("não guarda a pessoa sem confirmação de consentimento", () => {
    const onChange = vi.fn();
    render(<Account data={EMPTY} offline={false} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Nome da pessoa"), { target: { value: "Rosa" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar pessoa de confiança" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/aceitou receber/);
  });
});
