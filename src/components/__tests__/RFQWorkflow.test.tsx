import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import RFQForm from "@/components/RFQForm";
import { resetTurnstileScriptLoaderForTests } from "@/components/TurnstileWidget";

describe("Greenstar RFQForm workflow integration", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetTurnstileScriptLoaderForTests();
    document.head.innerHTML = "";
    delete window.turnstile;
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it("renders Greenstar automation categories instead of generic PLC/VFD categories", () => {
    render(<RFQForm />);

    const select = screen.getByLabelText(/Product \/ Service Category/i);
    expect(select).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Automatic Sliding Gate" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Automatic Boom Barriers" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /PLC Systems/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Variable Frequency Drives/i })).not.toBeInTheDocument();
  });

  it("validates Turnstile token, submits formal RFQ payload, and displays delivery status", async () => {
    let capturedCallback: ((token: string) => void) | undefined;
    const mockReset = jest.fn();

    window.turnstile = {
      render: (_el, options) => {
        capturedCallback = options.callback;
        return "rfq-widget";
      },
      reset: mockReset,
      remove: jest.fn(),
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        persisted: true,
        databaseStatus: "saved",
        emailStatus: "sent",
        message: "Quotation request saved and forwarded to our engineering team.",
      }),
    }) as unknown as typeof fetch;

    render(
      <RFQForm
        categoryOptions={["Automatic Sliding Gate", "Automatic Boom Barriers"]}
        turnstileConfig={{
          enabled: true,
          siteKey: "test-rfq-site-key",
          misconfigured: false,
        }}
      />
    );

    await waitFor(() => expect(capturedCallback).toBeDefined());

    fireEvent.change(screen.getByLabelText(/Contact Name/i), {
      target: { value: "Hari Bahadur KC" },
    });
    fireEvent.change(screen.getByLabelText(/Company \/ Organization/i), {
      target: { value: "Butwal Trade Center" },
    });
    fireEvent.change(screen.getByLabelText(/Work Email/i), {
      target: { value: "hari@butwaltrade.com.np" },
    });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: "+977 9840913391" },
    });
    fireEvent.change(screen.getByLabelText(/Product \/ Service Category/i), {
      target: { value: "Automatic Boom Barriers" },
    });
    fireEvent.change(screen.getByLabelText(/Quantity/i), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByLabelText(/Project Specifications/i), {
      target: { value: "Three 4m boom barriers with RFID readers for Main Gate." },
    });

    // Submitting before solving Turnstile must be blocked client-side
    fireEvent.click(screen.getByRole("button", { name: /Submit Request for Quotation/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Please complete the security check before submitting/i)
      ).toBeInTheDocument();
    });
    expect(global.fetch).not.toHaveBeenCalled();

    // Solve widget and submit
    act(() => {
      capturedCallback?.("rfq-valid-token");
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Request for Quotation/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/rfq",
        expect.objectContaining({
          method: "POST",
        })
      );
    });

    const submittedBody = JSON.parse(
      String(((global.fetch as jest.Mock).mock.calls[0][1] as RequestInit).body)
    );
    expect(submittedBody).toMatchObject({
      name: "Hari Bahadur KC",
      company: "Butwal Trade Center",
      productInterest: "Automatic Boom Barriers",
      quantity: 3,
      source: "rfq_form",
      turnstileToken: "rfq-valid-token",
    });

    await waitFor(() => {
      expect(screen.getByText(/Quotation Request Received/i)).toBeInTheDocument();
    });
    expect(screen.getByText("saved")).toBeInTheDocument();
    expect(screen.getByText("sent")).toBeInTheDocument();
  });
});
