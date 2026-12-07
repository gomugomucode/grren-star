"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";
import { HOTSPOTS, ZONES, type Hotspot, type ZoneFilter } from "@/data/hotspots";
import { SCENE_MARKUP } from "@/components/home/scene-markup";
import styles from "@/components/home/ProductDiagram.module.css";

const VB = { x: 230, y: 84, w: 1140, h: 640 } as const;

function toViewportCoords(h: Hotspot) {
  return {
    left: ((h.x * 16 - VB.x) / VB.w) * 100,
    top: ((h.y * 8 - VB.y) / VB.h) * 100,
  };
}

export default function ProductDiagram() {
  const planeRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const pendingScrollRef = useRef(false);

  const [current, setCurrent] = useState<Hotspot | null>(null);
  const [activeZone, setActiveZone] = useState<ZoneFilter>("all");
  const [paused, setPaused] = useState(false);
  const [transform, setTransform] = useState("");

  const computeZoom = useCallback((h: Hotspot) => {
    const plane = planeRef.current;
    if (!plane) return "";
    const W = plane.clientWidth;
    const H = plane.clientHeight;
    const s = h.z;
    const { left, top } = toViewportCoords(h);
    const px = (left / 100) * W;
    const py = (top / 100) * H + (24 * W) / VB.w;
    const tx = Math.min(0, Math.max(W - s * W, W / 2 - s * px));
    const ty = Math.min(0, Math.max(H - s * H, H / 2 - s * py));
    return `translate(${tx}px,${ty}px) scale(${s})`;
  }, []);

  const show = useCallback(
    (h: Hotspot) => {
      setCurrent(h);
      setTransform(computeZoom(h));
    },
    [computeZoom]
  );

  const hide = useCallback(() => {
    pendingScrollRef.current = false;
    setCurrent(null);
    setTransform("");
  }, []);

  useEffect(() => {
    const svg = worldRef.current?.querySelector("svg") ?? null;
    svgRef.current = svg;
    if (svg) {
      try {
        svg.unpauseAnimations?.();
        svg.setCurrentTime?.(0);
      } catch {
        // Ignore browsers without SMIL timing controls
      }
    }
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (paused) {
      svg.pauseAnimations?.();
    } else {
      svg.unpauseAnimations?.();
    }
  }, [paused]);

  useEffect(() => {
    if (current && pendingScrollRef.current) {
      pendingScrollRef.current = false;
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [current]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    const onResize = () => {
      if (current) {
        setTransform(computeZoom(current));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [current, computeZoom, hide]);

  return (
    <section
      id="site-diagram"
      className="pt-10 pb-8 sm:py-16 lg:py-24 bg-[#fafafa] relative"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-2xl mb-4 sm:mb-8">
          <div className="inline-flex items-center gap-2 mb-2 sm:mb-4">
            <span className="h-px w-8 bg-green-600 block" />
            <p className="text-xs font-bold text-green-700 tracking-[0.2em] uppercase">
              Interactive Site View
            </p>
          </div>
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1]">
            Automation for every entry point
          </h2>
          <p className="text-sm sm:text-lg text-slate-500 mt-2 sm:mt-4 font-light max-w-xl">
            Every system runs the way it does on site. Hover a point for its name, then select it to see how it works up close.
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto flex-nowrap sm:flex-wrap sm:justify-between pb-1 sm:pb-0 mb-3 sm:mb-4">
          <div
            className="flex items-center gap-2 flex-nowrap sm:flex-wrap shrink-0"
            role="group"
            aria-label="Filter by area"
          >
            {ZONES.map((z) => {
              const isSelected = activeZone === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    hide();
                    setActiveZone(z.id);
                  }}
                  className={`interactive shrink-0 whitespace-nowrap text-xs sm:text-sm font-medium px-3.5 py-1.5 rounded-full border transition-colors ${
                    isSelected
                      ? "bg-[#15803d] border-[#15803d] text-white"
                      : "bg-[#E3EBE4] border-[#CBD8CD] text-slate-900 hover:bg-[#d5e2d7]"
                  }`}
                >
                  {z.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            id="pause"
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
            className="interactive shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3.5 py-1.5 rounded-full border border-[#CBD8CD] bg-[#E3EBE4] text-slate-900 hover:bg-[#d5e2d7] transition-colors"
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5 text-green-700" />
                Play motion
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 text-green-700" />
                Pause motion
              </>
            )}
          </button>
        </div>

        <div className={styles.frame}>
          <div
            ref={planeRef}
            onClick={() => {
              if (current) hide();
            }}
            className={`${styles.plane} ${current ? styles.planeZoomed : ""}`}
          >
            <div
              ref={worldRef}
              className={styles.world}
              style={{ transform }}
            >
              <div
                className={styles.svgHost}
                dangerouslySetInnerHTML={{ __html: SCENE_MARKUP }}
              />

              {HOTSPOTS.map((h) => {
                const isDim = activeZone !== "all" && h.zone !== activeZone;
                const { left, top } = toViewportCoords(h);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      show(h);
                    }}
                    style={{ left: `${left}%`, top: `${top}%` }}
                    aria-label={`${h.id}: ${h.title}`}
                    data-name={h.title}
                    className={`${styles.pin} hidden sm:block interactive ${
                      isDim ? styles.pinDim : ""
                    }`}
                  >
                    <b>{h.id}</b>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Product Picker (below 640px) */}
          <div
            className="flex sm:hidden gap-2 mt-3 overflow-x-auto snap-x snap-mandatory flex-nowrap pb-1"
            role="group"
            aria-label="Select a product"
          >
            {HOTSPOTS.map((h) => {
              const isActive = current?.id === h.id;
              const isDim = activeZone !== "all" && h.zone !== activeZone;
              return (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    pendingScrollRef.current = true;
                    show(h);
                  }}
                  className={`interactive snap-start shrink-0 min-h-[44px] px-3.5 py-2 rounded-full border text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? "bg-[#15803d] border-[#15803d] text-white shadow-xs"
                      : "bg-white border-[#CBD8CD] text-slate-900 hover:bg-[#E3EBE4]"
                  } ${isDim && !isActive ? "opacity-45" : ""}`}
                >
                  {`${h.id} ${h.title}`}
                </button>
              );
            })}
          </div>

          {current && (
            <div
              ref={cardRef}
              className={styles.card}
              role="dialog"
              aria-label="How it works"
            >
              <h3 className="m-0 mb-1 text-[1.05rem] font-bold text-slate-900">
                {current.title}
              </h3>
              <p className="m-0 mb-2 text-[0.92rem] text-slate-500">
                {current.desc}
              </p>
              <p className="m-0 mb-3 text-[0.92rem] text-slate-900">
                {current.how}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={hide}
                  className="interactive text-[0.92rem] font-medium px-3.5 py-1.5 rounded-full border border-[#CBD8CD] bg-[#E3EBE4] text-slate-900 hover:bg-[#d5e2d7] transition-colors"
                >
                  Back to full view
                </button>
                <Link
                  href={`/products/${current.slug}`}
                  className="interactive inline-flex items-center gap-1 text-[0.92rem] font-semibold text-green-700 hover:text-green-800 transition-colors"
                >
                  Explore system
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
