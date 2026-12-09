import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import ChatWidget from "@/components/ChatWidget";
import { products } from "@/lib/products";
import { siteConfig } from "@/lib/site-config";

describe("ChatWidget", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function openWidget() {
    render(<ChatWidget />);
    const launcher = screen.getByRole("button", { name: "Open support chat" });
    fireEvent.click(launcher);
    return screen.getByRole("dialog", {
      name: `${siteConfig.name} Assistant`,
    });
  }

  function expectPersistentContactBarPresent() {
    const contactBar = screen.getByRole("region", { name: "Direct contact" });
    expect(
      within(contactBar).queryByText(siteConfig.phoneDisplay)
    ).not.toBeInTheDocument();

    const callBarLink = within(contactBar).getByRole("link", {
      name: "Call",
    });
    expect(callBarLink).toHaveAttribute(
      "href",
      `tel:${siteConfig.phone.replace(/\s/g, "")}`
    );

    const whatsappBarLink = within(contactBar).getByRole("link", {
      name: "WhatsApp",
    });
    expect(whatsappBarLink).toHaveAttribute(
      "href",
      expect.stringContaining(`https://wa.me/${siteConfig.whatsapp}?text=`)
    );
    expect(
      within(contactBar).queryByText(siteConfig.businessHours)
    ).not.toBeInTheDocument();
  }

  it("renders persistent contact bar, initial product chips, and disappears chips after first user message", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: true,
        ai: false,
        answer: {
          title: products[0].title,
          summary: products[0].description,
          sections: [
            {
              heading: "How to use",
              items: [products[0].howToUse[0]],
            },
          ],
        },
        sources: [
          {
            title: products[0].title,
            url: `/products/${products[0].slug}`,
          },
        ],
      }),
    } as Response);

    const dialog = openWidget();
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByText("Entrance & home automation, Nepal")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Order on WhatsApp" })
    ).toHaveAttribute(
      "href",
      expect.stringContaining(`https://wa.me/${siteConfig.whatsapp}?text=`)
    );

    const input = screen.getByRole("textbox", { name: "Ask a question" });
    expect(input).toHaveFocus();

    expectPersistentContactBarPresent();

    for (const product of products.slice(0, 3)) {
      expect(
        screen.getByRole("button", { name: product.title })
      ).toBeInTheDocument();
    }
    expect(
      screen.getByRole("link", { name: "Request a quote" })
    ).toHaveAttribute(
      "href",
      expect.stringContaining(`https://wa.me/${siteConfig.whatsapp}?text=`)
    );

    fireEvent.click(screen.getByRole("button", { name: products[0].title }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 3, name: products[0].title })
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("button", { name: products[1].title })
    ).not.toBeInTheDocument();
    expect(screen.getByText("Follow-up questions:")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: `How to use ${products[0].title}?` })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "What products can I see?" })
    ).toBeInTheDocument();
    expectPersistentContactBarPresent();

    fireEvent.click(
      screen.getByRole("button", { name: `How to use ${products[0].title}?` })
    );
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
    expect(global.fetch).toHaveBeenLastCalledWith(
      "/api/chat",
      expect.objectContaining({
        method: "POST",
      })
    );
    const lastCallInit = (global.fetch as jest.Mock).mock.calls[1]?.[1] as {
      body: string;
    };
    const parsedBody = JSON.parse(lastCallInit.body) as {
      q: string;
      history?: { role: string; text: string }[];
    };
    expect(parsedBody.q).toBe(`How to use ${products[0].title}?`);
    expect(parsedBody.history?.length).toBeGreaterThan(0);
  });

  it("renders structured found answer card with sections, source pills, prefilled footer, and AI note when ai: true", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: true,
        ai: true,
        answer: {
          title: "Automatic Sliding Gate",
          summary: "Reliable motorized gate control for homes and factories.",
          sections: [
            {
              heading: "How to use",
              items: [
                "Use remote or WiFi controller.",
                "Keep the gate track clean.",
              ],
            },
          ],
        },
        sources: [
          {
            title: "Automatic Sliding Gate",
            url: "/products/automatic-sliding-gate",
          },
        ],
      }),
    } as Response);

    openWidget();

    const input = screen.getByRole("textbox", { name: "Ask a question" });
    fireEvent.change(input, { target: { value: "sliding gate" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 3, name: "Automatic Sliding Gate" })
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText("Reliable motorized gate control for homes and factories.")
    ).toBeInTheDocument();
    expect(screen.getByText("How to use")).toBeInTheDocument();
    expect(screen.getByText("Use remote or WiFi controller.")).toBeInTheDocument();
    expect(screen.getByText("Keep the gate track clean.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View: Automatic Sliding Gate" })
    ).toHaveAttribute("href", "/products/automatic-sliding-gate");

    expect(
      screen.getByText(
        `Need help or a quote? Call ${siteConfig.phoneDisplay} or WhatsApp us`
      )
    ).toBeInTheDocument();

    const callLinks = screen.getAllByRole("link", { name: "Call" });
    expect(callLinks[0]).toHaveAttribute(
      "href",
      `tel:${siteConfig.phone.replace(/\s/g, "")}`
    );

    const footerWhatsApp = screen
      .getAllByRole("link", { name: "WhatsApp" })
      .find((link) =>
        link
          .getAttribute("href")
          ?.includes(encodeURIComponent("Automatic Sliding Gate"))
      );
    expect(footerWhatsApp).toBeDefined();

    expect(
      screen.getByText(
        "Generated from our website content. Please confirm details with us."
      )
    ).toBeInTheDocument();

    expectPersistentContactBarPresent();
  });

  it("renders not-found message with the same contact footer and closes on Escape", async () => {
    const waUrl = `https://wa.me/${siteConfig.whatsapp}?text=Hello`;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: false,
        message: `I couldn't find that answer on our website. Please call us at ${siteConfig.phoneDisplay} or reach us on WhatsApp and our team will be glad to help.`,
        phone: siteConfig.phoneDisplay,
        whatsapp: waUrl,
      }),
    } as Response);

    openWidget();

    const input = screen.getByRole("textbox", { name: "Ask a question" });
    fireEvent.change(input, { target: { value: "price of bitcoin" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          `I couldn't find that answer on our website. Please call us at ${siteConfig.phoneDisplay} or reach us on WhatsApp and our team will be glad to help.`
        )
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText(
        `Need help or a quote? Call ${siteConfig.phoneDisplay} or WhatsApp us`
      )
    ).toBeInTheDocument();
    const callLinks = screen.getAllByRole("link", { name: "Call" });
    expect(callLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of callLinks) {
      expect(link).toHaveAttribute(
        "href",
        `tel:${siteConfig.phone.replace(/\s/g, "")}`
      );
    }
    expectPersistentContactBarPresent();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: `${siteConfig.name} Assistant` })
      ).not.toBeInTheDocument();
    });
  });

  it("renders HTML or script tags inside answer fields as plain text only", async () => {
    const xssTitle = '<script>window.__xss=1</script>Sliding Gate';
    const xssSummary = 'Summary with <img src=x onerror="alert(1)"> tag';
    const xssItem = '<b>Bold</b> and <script>alert(2)</script>';

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        found: true,
        ai: false,
        answer: {
          title: xssTitle,
          summary: xssSummary,
          sections: [
            {
              heading: "<i>Check</i>",
              items: [xssItem],
            },
          ],
        },
        sources: [],
      }),
    } as Response);

    const { container } = render(<ChatWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Open support chat" }));

    const input = screen.getByRole("textbox", { name: "Ask a question" });
    fireEvent.change(input, { target: { value: "sliding gate" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(screen.getByText(xssTitle)).toBeInTheDocument();
    });

    expect(screen.getByText(xssSummary)).toBeInTheDocument();
    expect(screen.getByText("<i>Check</i>")).toBeInTheDocument();
    expect(screen.getByText(xssItem)).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
  });
});
