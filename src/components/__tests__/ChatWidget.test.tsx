import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import ChatWidget from "@/components/ChatWidget";
import { siteConfig } from "@/lib/site-config";

describe("ChatWidget", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("shows Call us and WhatsApp us buttons when API returns found: false", async () => {
    const waUrl = `https://wa.me/${siteConfig.whatsapp}?text=Hello`;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: false,
        message: `I couldn't find that answer on our website. Please call us at ${siteConfig.phoneDisplay}.`,
        phone: siteConfig.phoneDisplay,
        whatsapp: waUrl,
      }),
    } as Response);

    render(<ChatWidget />);

    const launcher = screen.getByRole("button", { name: "Open support chat" });
    fireEvent.click(launcher);

    const dialog = screen.getByRole("dialog", {
      name: "Greenstar Suppliers Assistant",
    });
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByText(
        `Hello! Welcome to ${siteConfig.name}. Ask me about our products, how to use them, or how to install them.`
      )
    ).toBeInTheDocument();

    const input = screen.getByRole("textbox", { name: "Ask a question" });
    expect(input).toHaveFocus();

    fireEvent.change(input, { target: { value: "price of bitcoin" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Call us" })).toHaveAttribute(
        "href",
        `tel:${siteConfig.phoneDisplay.replace(/\s/g, "")}`
      );
    });

    expect(screen.getByRole("link", { name: "WhatsApp us" })).toHaveAttribute(
      "href",
      waUrl
    );
  });

  it("renders source links for found responses and closes on Escape", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: true,
        answer: "Smooth, secure operation for residential and industrial gates.",
        sources: [
          {
            title: "Automatic Sliding Gate",
            url: "/products/automatic-sliding-gate",
          },
        ],
      }),
    } as Response);

    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Open support chat" }));

    const input = screen.getByRole("textbox", { name: "Ask a question" });
    fireEvent.change(input, { target: { value: "sliding gate" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "Learn more: Automatic Sliding Gate" })
      ).toHaveAttribute("href", "/products/automatic-sliding-gate");
    });

    expect(
      screen.queryByText(
        "Generated from our website content. Please confirm details with us."
      )
    ).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "Greenstar Suppliers Assistant" })
      ).not.toBeInTheDocument();
    });
  });

  it("shows the website-content AI disclaimer when ai: true is returned", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: true,
        ai: true,
        answer: "Automatic sliding gates support residential and industrial properties.",
        sources: [
          {
            title: "Automatic Sliding Gate",
            url: "/products/automatic-sliding-gate",
          },
        ],
      }),
    } as Response);

    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Open support chat" }));

    const input = screen.getByRole("textbox", { name: "Ask a question" });
    fireEvent.change(input, { target: { value: "tell me about sliding gates" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(
        screen.getByText(
          "Generated from our website content. Please confirm details with us."
        )
      ).toBeInTheDocument();
    });
  });

  it("sends a quick starter question when clicked", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: true,
        answer: "We supply 12 automation systems.",
        sources: [{ title: "Browse All Products", url: "/products" }],
      }),
    } as Response);
    global.fetch = fetchMock;

    render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Open support chat" }));

    fireEvent.click(
      screen.getByRole("button", { name: "What products can I see?" })
    );

    await waitFor(() => {
      expect(
        screen.getByText("We supply 12 automation systems.")
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ q: "What products can I see?" }),
      })
    );

    expect(
      screen.getByRole("button", { name: "How to order?" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "What products can I see?" })
    ).not.toBeInTheDocument();
  });
});
