import { StrictMode } from "react";
import { render, act } from "@testing-library/react";

const mockLenisRaf = jest.fn();
const mockLenisDestroy = jest.fn();
const mockLenisCtor = jest.fn().mockImplementation(() => ({
  raf: (...args: unknown[]) => mockLenisRaf(...args),
  destroy: () => mockLenisDestroy(),
}));

jest.mock("lenis", () => ({
  __esModule: true,
  default: function (...args: unknown[]) {
    return mockLenisCtor(...args);
  },
}));

import SmoothScroll from "@/components/SmoothScroll";

describe("SmoothScroll RAF lifecycle and reduced motion", () => {
  const originalMatchMedia = window.matchMedia;
  const originalRaf = window.requestAnimationFrame;
  const originalCancelRaf = window.cancelAnimationFrame;

  beforeEach(() => {
    mockLenisRaf.mockClear();
    mockLenisDestroy.mockClear();
    mockLenisCtor.mockClear();
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
  });

  it("skips Lenis loop completely when prefers-reduced-motion is enabled and reacts to toggle", () => {
    let changeListener: ((ev: MediaQueryListEvent) => void) | null = null;
    const mql = {
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      addEventListener: (_type: string, fn: (ev: MediaQueryListEvent) => void) => {
        changeListener = fn;
      },
      removeEventListener: jest.fn(),
    } as unknown as MediaQueryList;

    window.matchMedia = jest.fn().mockReturnValue(mql);
    const rafSpy = jest.fn().mockReturnValue(101);
    const cancelSpy = jest.fn();
    window.requestAnimationFrame = rafSpy;
    window.cancelAnimationFrame = cancelSpy;

    const { unmount } = render(
      <SmoothScroll>
        <div>Content</div>
      </SmoothScroll>
    );

    expect(mockLenisCtor).not.toHaveBeenCalled();
    expect(rafSpy).not.toHaveBeenCalled();

    // Turning reduced motion off starts a single loop
    act(() => {
      Object.defineProperty(mql, "matches", { value: false, configurable: true });
      changeListener?.({ matches: false } as MediaQueryListEvent);
    });
    expect(mockLenisCtor).toHaveBeenCalledTimes(1);
    expect(rafSpy).toHaveBeenCalledTimes(1);

    // Turning reduced motion back on cancels outstanding RAF and destroys Lenis
    act(() => {
      Object.defineProperty(mql, "matches", { value: true, configurable: true });
      changeListener?.({ matches: true } as MediaQueryListEvent);
    });
    expect(cancelSpy).toHaveBeenCalledWith(101);
    expect(mockLenisDestroy).toHaveBeenCalledTimes(1);

    unmount();
  });

  it("cancels outstanding animation frames cleanly under React StrictMode double-mount", () => {
    window.matchMedia = jest.fn().mockReturnValue({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    });

    let nextId = 1;
    const activeFrames = new Set<number>();
    window.requestAnimationFrame = jest.fn(() => {
      const id = nextId++;
      activeFrames.add(id);
      return id;
    });
    window.cancelAnimationFrame = jest.fn((id: number) => {
      activeFrames.delete(id);
    });

    const { unmount } = render(
      <StrictMode>
        <SmoothScroll>
          <div>Strict Child</div>
        </SmoothScroll>
      </StrictMode>
    );

    // StrictMode runs setup -> cleanup -> setup: only 1 active RAF frame remains
    expect(activeFrames.size).toBe(1);

    unmount();
    expect(activeFrames.size).toBe(0);
    expect(mockLenisDestroy).toHaveBeenCalledTimes(mockLenisCtor.mock.calls.length);
  });
});
