import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import ProductDiagram from "@/components/home/ProductDiagram";
import { HOTSPOTS, STORY_STAGES, ZONES } from "@/data/hotspots";

describe("ProductDiagram (Interactive Site View)", () => {
  it("renders the SVG scene, all 12 hotspot pins, timeline stages, and controls", () => {
    render(<ProductDiagram />);

    const svg = document.querySelector("svg#scene");
    expect(svg).toBeInTheDocument();

    for (const hotspot of HOTSPOTS) {
      expect(
        screen.getByRole("button", { name: `${hotspot.id}: ${hotspot.title}` })
      ).toBeInTheDocument();
    }

    for (const stage of STORY_STAGES) {
      expect(
        screen.getByRole("button", {
          name: `Jump to stage ${stage.id}: ${stage.title}`,
        })
      ).toBeInTheDocument();
    }

    expect(screen.getByText(`1 / ${STORY_STAGES.length}`)).toBeInTheDocument();
  });

  it("opens the product dialog on pin click and closes on Back to full view", () => {
    render(<ProductDiagram />);

    fireEvent.click(screen.getByRole("button", { name: "2: Sliding Gate" }));

    const dialog = screen.getByRole("dialog", { name: "How it works" });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Sliding Gate");
    expect(
      screen.getByRole("link", { name: /Explore system/i })
    ).toHaveAttribute("href", "/products/automatic-sliding-gate");

    fireEvent.click(screen.getByRole("button", { name: "Back to full view" }));
    expect(
      screen.queryByRole("dialog", { name: "How it works" })
    ).not.toBeInTheDocument();
  });

  it("advances and wraps stages with Next and Previous even without SMIL SVG methods", () => {
    render(<ProductDiagram />);

    const nextButton = screen.getByRole("button", { name: "Next" });
    const prevButton = screen.getByRole("button", { name: "Previous" });

    fireEvent.click(nextButton);
    expect(screen.getByText(`2 / ${STORY_STAGES.length}`)).toBeInTheDocument();

    fireEvent.click(nextButton);
    expect(screen.getByText(`3 / ${STORY_STAGES.length}`)).toBeInTheDocument();

    fireEvent.click(prevButton);
    expect(screen.getByText(`2 / ${STORY_STAGES.length}`)).toBeInTheDocument();

    fireEvent.click(prevButton);
    expect(screen.getByText(`1 / ${STORY_STAGES.length}`)).toBeInTheDocument();

    fireEvent.click(prevButton);
    expect(
      screen.getByText(`${STORY_STAGES.length} / ${STORY_STAGES.length}`)
    ).toBeInTheDocument();
  });

  it("switches zone filter buttons and closes open card", () => {
    render(<ProductDiagram />);

    fireEvent.click(screen.getByRole("button", { name: "1: Access Control" }));
    expect(screen.getByRole("dialog", { name: "How it works" })).toBeInTheDocument();

    const zoneBtn = screen.getByRole("button", { name: ZONES[1].label });
    fireEvent.click(zoneBtn);

    expect(zoneBtn).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.queryByRole("dialog", { name: "How it works" })
    ).not.toBeInTheDocument();
  });
});
