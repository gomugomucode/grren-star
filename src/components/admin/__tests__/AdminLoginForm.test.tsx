import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

describe("AdminLoginForm", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("shows server error on failed sign-in and navigates directly to /admin on success", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: "Invalid credentials." }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, authenticated: true }),
      });

    global.fetch = fetchMock as unknown as typeof fetch;
    const onNavigate = jest.fn();

    render(<AdminLoginForm isConfigured={true} onSuccessNavigate={onNavigate} />);

    const input = screen.getByLabelText("Admin Password");
    const button = screen.getByRole("button", { name: "Sign in" });

    fireEvent.change(input, { target: { value: "wrong-pass" } });
    fireEvent.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials.");
    expect(onNavigate).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "correct-pass" } });
    fireEvent.click(button);

    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith("/admin"));
    expect(fetchMock).toHaveBeenLastCalledWith("/api/admin/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "correct-pass" }),
    });
  });
});
