import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import DeaSection from "@/components/DeaSection";
import { deaData } from "@/data/dea";

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: { src: string; alt: string; unoptimized?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={props.src} alt={props.alt} data-unoptimized={String(Boolean(props.unoptimized))} />
  ),
}));

describe("DeaSection signed asset delivery", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("renders signed /api/assets URLs for protected diagrams when ASSET_SIGNING_SECRET is configured", () => {
    process.env.ASSET_SIGNING_SECRET = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6!";
    delete process.env.ADMIN_SESSION_SECRET;

    render(<DeaSection />);

    // Brand logo remains public asset
    const logoImg = screen.getByAltText(deaData.logo.alt);
    expect(logoImg).toHaveAttribute("src", deaData.logo.src);

    // Every DEA diagram resolves to a signed expiring /api/assets URL
    for (const diagram of deaData.diagrams) {
      const img = screen.getByAltText(diagram.alt);
      const src = img.getAttribute("src") ?? "";
      expect(src).toMatch(/^\/api\/assets\/dea\/.+\?exp=\d+&sig=[A-Za-z0-9_-]+$/);
      expect(img).toHaveAttribute("data-unoptimized", "true");
    }
  });

  it("fails closed when only ADMIN_SESSION_SECRET is set and ASSET_SIGNING_SECRET is missing", () => {
    delete process.env.ASSET_SIGNING_SECRET;
    process.env.ADMIN_SESSION_SECRET = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6!";

    render(<DeaSection />);

    for (const diagram of deaData.diagrams) {
      expect(screen.queryByAltText(diagram.alt)).not.toBeInTheDocument();
    }
    expect(
      screen.getAllByText(/Protected diagram unavailable/i).length
    ).toBe(deaData.diagrams.length);
  });
});
