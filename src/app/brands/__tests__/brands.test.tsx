import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import BrandsPage from "@/app/brands/page";
import BrandDetailPage from "@/app/brands/[slug]/page";
import { brands } from "@/data/brands";

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: { src: string; alt: string; unoptimized?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={props.src} alt={props.alt} data-unoptimized={String(Boolean(props.unoptimized))} />
  ),
}));

jest.mock("../../../components/Navbar", () => ({
  __esModule: true,
  default: () => <nav aria-label="Navbar" />,
}));

jest.mock("../../../components/Footer", () => ({
  __esModule: true,
  default: () => <footer />,
}));

describe("Brand pages (DEA motor/dimensions gallery & Ditec/Omkar products)", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("renders signed DEA motor & dimension diagrams cleanly on /brands/dea without a lock icon", async () => {
    process.env.ASSET_SIGNING_SECRET = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6!";

    const page = await BrandDetailPage({ params: Promise.resolve({ slug: "dea" }) });
    const { container } = render(page);

    expect(screen.getByText(/DEA Motor Unit & Physical Dimensions/i)).toBeInTheDocument();
    expect(screen.getAllByText("261 × 198 × 340 mm").length).toBeGreaterThanOrEqual(1);

    const motorImg = screen.getByAltText(/DEA Italian-made 24V DC sliding gate motor unit/i);
    expect(motorImg.getAttribute("src")).toMatch(/^\/api\/assets\/dea\/dea-motor\.png\?exp=\d+&sig=/);

    const dimensionsImg = screen.getByAltText(/DEA electric sliding gate motor dimensions diagram/i);
    expect(dimensionsImg.getAttribute("src")).toMatch(/^\/api\/assets\/dea\/dea-dimensions\.jpg\?exp=\d+&sig=/);

    expect(container.querySelector("svg.lucide-lock")).toBeNull();
  });

  it("renders fetched Ditec and Omkar automation products on /brands/ditec and /brands/omkar", async () => {
    const ditecPage = await BrandDetailPage({ params: Promise.resolve({ slug: "ditec" }) });
    render(ditecPage);

    expect(screen.getByRole("heading", { level: 1, name: "Ditec" })).toBeInTheDocument();
    expect(screen.getByText("Ditec NeoS & NeoS+")).toBeInTheDocument();
    expect(screen.getByAltText("Ditec NeoS & NeoS+")).toHaveAttribute(
      "src",
      "/brands/ditec-motor.png"
    );
    expect(screen.getByText("Ditec Cross")).toBeInTheDocument();
    expect(screen.getByText("Ditec Qik")).toBeInTheDocument();
    expect(screen.getByAltText("Ditec Qik")).toHaveAttribute(
      "src",
      "/brands/ditec-boom-barrier.png"
    );

    const omkarPage = await BrandDetailPage({ params: Promise.resolve({ slug: "omkar" }) });
    render(omkarPage);

    expect(screen.getByRole("heading", { level: 1, name: "Omkar" })).toBeInTheDocument();
    expect(screen.getByText("Omkar Sliding Gate Motors")).toBeInTheDocument();
    expect(screen.getByAltText("Omkar Sliding Gate Motors")).toHaveAttribute(
      "src",
      "/brands/omkar-sliding-motor.jpg"
    );
    expect(screen.getByText("Omkar Rolling Shutter Motors")).toBeInTheDocument();
    expect(screen.getByAltText("Omkar Rolling Shutter Motors")).toHaveAttribute(
      "src",
      "/brands/omkar-rolling-shutter-motor.jpg"
    );
    expect(screen.getByText("Omkar Automatic Boom Barriers")).toBeInTheDocument();
    expect(brands.find((b) => b.slug === "omkar")?.models?.length).toBeGreaterThanOrEqual(3);
  });

  it("renders brand cards on /brands without system count numbers", async () => {
    render(<BrandsPage />);

    expect(screen.getByRole("link", { name: /^View DEA$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^View Ditec$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^View Omkar$/i })).toBeInTheDocument();
    expect(screen.queryByText(/\(\d+\)/)).not.toBeInTheDocument();
  });
});
