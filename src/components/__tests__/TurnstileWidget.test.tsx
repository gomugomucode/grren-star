import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("framer-motion", () => ({
  __esModule: true,
  motion: {
    div: (
      props: React.HTMLAttributes<HTMLDivElement> & {
        initial?: unknown;
        whileInView?: unknown;
        viewport?: unknown;
        transition?: unknown;
      }
    ) => {
      const domProps = { ...props };
      delete domProps.initial;
      delete domProps.whileInView;
      delete domProps.viewport;
      delete domProps.transition;
      return <div {...domProps} />;
    },
  },
}));

import TurnstileWidget, {
  resetTurnstileScriptLoaderForTests,
} from "@/components/TurnstileWidget";
import ContactForm from "@/components/ContactForm";

describe("TurnstileWidget and ContactForm integration", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetTurnstileScriptLoaderForTests();
    document.head.innerHTML = "";
    delete window.turnstile;
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it("renders misconfiguration warning clearly when site key is missing", () => {
    const onTokenChange = jest.fn();
    render(
      <TurnstileWidget
        enabled={false}
        siteKey=""
        misconfigured={true}
        misconfigurationReason="missing-site-key"
        onTokenChange={onTokenChange}
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/NEXT_PUBLIC_TURNSTILE_SITE_KEY/i);
  });

  it("renders widget, emits tokens, handles expiration, and resets via resetNonce", async () => {
    const onTokenChange = jest.fn();
    let capturedOptions: {
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
    } | null = null;
    const mockReset = jest.fn();
    const mockRemove = jest.fn();

    window.turnstile = {
      render: (_el, options) => {
        capturedOptions = options;
        return "widget-1";
      },
      reset: mockReset,
      remove: mockRemove,
    };

    const { rerender } = render(
      <TurnstileWidget
        enabled={true}
        siteKey="test-site-key"
        resetNonce={0}
        onTokenChange={onTokenChange}
      />
    );

    await waitFor(() => expect(capturedOptions).not.toBeNull());

    act(() => {
      capturedOptions?.callback?.("cf-token-123");
    });
    expect(onTokenChange).toHaveBeenCalledWith("cf-token-123");
    expect(screen.getByText(/Security check completed/i)).toBeInTheDocument();

    act(() => {
      capturedOptions?.["expired-callback"]?.();
    });
    expect(onTokenChange).toHaveBeenLastCalledWith("");
    expect(screen.getByText(/Security check expired/i)).toBeInTheDocument();

    rerender(
      <TurnstileWidget
        enabled={true}
        siteKey="test-site-key"
        resetNonce={1}
        onTokenChange={onTokenChange}
      />
    );
    expect(mockReset).toHaveBeenCalledWith("widget-1");
  });

  it("blocks submit without Turnstile token, sends token when solved, and resets widget on failure", async () => {
    let capturedCallback: ((token: string) => void) | undefined;
    const mockReset = jest.fn();

    window.turnstile = {
      render: (_el, options) => {
        capturedCallback = options.callback;
        return "contact-widget";
      },
      reset: mockReset,
      remove: jest.fn(),
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        success: false,
        message: "Bot verification failed. Please complete the security check and try again.",
        resetTurnstile: true,
      }),
    }) as unknown as typeof fetch;

    render(
      <ContactForm
        turnstileConfig={{
          enabled: true,
          siteKey: "test-site-key",
          misconfigured: false,
        }}
      />
    );

    await waitFor(() => expect(capturedCallback).toBeDefined());

    fireEvent.change(screen.getByLabelText(/Your Name/i), {
      target: { value: "Sita Gurung" },
    });
    fireEvent.change(screen.getByLabelText(/^Email/i), {
      target: { value: "sita@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Phone/i), {
      target: { value: "+977 9840913391" },
    });
    fireEvent.change(screen.getByLabelText(/Product \/ Service/i), {
      target: { value: "Automatic Sliding Gate" },
    });
    fireEvent.change(screen.getByLabelText(/Requirements & Location/i), {
      target: { value: "Need sliding gate installation in Butwal" },
    });

    // Attempt without solving Turnstile
    fireEvent.click(screen.getByRole("button", { name: /Send Enquiry/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Please complete the security check before submitting/i)
      ).toBeInTheDocument();
    });
    expect(global.fetch).not.toHaveBeenCalled();

    // Solve Turnstile, then trigger server failure and verify token sent + reset triggered
    act(() => {
      capturedCallback?.("valid-widget-token");
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Enquiry/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
    const fetchInit = (global.fetch as jest.Mock).mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(fetchInit.body))).toMatchObject({
      turnstileToken: "valid-widget-token",
      source: "contact_page",
    });

    await waitFor(() => {
      expect(mockReset).toHaveBeenCalledWith("contact-widget");
    });
  });

  it("disables ContactForm submission completely when Turnstile configuration is invalid", () => {
    render(
      <ContactForm
        turnstileConfig={{
          enabled: false,
          siteKey: "",
          misconfigured: true,
          misconfigurationReason: "missing-both-keys",
        }}
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      /NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are both missing/i
    );
    expect(screen.getByRole("button", { name: /Send Enquiry/i })).toBeDisabled();
  });
});
