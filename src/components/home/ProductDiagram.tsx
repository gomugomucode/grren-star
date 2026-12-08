"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  HOTSPOTS,
  STORY_DURATION_SECONDS,
  STORY_STAGES,
  ZONES,
  type Hotspot,
  type StoryStage,
  type ZoneFilter,
} from "@/data/hotspots";
import { SCENE_MARKUP } from "@/components/home/scene-markup";
import styles from "@/components/home/ProductDiagram.module.css";

const VB = { x: 230, y: 84, w: 1140, h: 640 } as const;

function toViewportCoords(h: Hotspot) {
  return {
    left: ((h.x * 16 - VB.x) / VB.w) * 100,
    top: ((h.y * 8 - VB.y) / VB.h) * 100,
  };
}

function getStageAtTime(t: number): StoryStage {
  for (const stage of STORY_STAGES) {
    if (t >= stage.start && t < stage.end) {
      return stage;
    }
  }
  return STORY_STAGES[STORY_STAGES.length - 1];
}

export default function ProductDiagram() {
  const planeRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const stepFillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const pendingScrollRef = useRef(false);
  const currentRef = useRef<Hotspot | null>(null);
  const pausedRef = useRef(false);
  const simTimeRef = useRef(0);
  const lastFrameMsRef = useRef<number | null>(null);
  const lastSvgTimeRef = useRef<number | null>(null);
  const frozenSvgFramesRef = useRef(0);

  const [current, setCurrent] = useState<Hotspot | null>(null);
  const [activeZone, setActiveZone] = useState<ZoneFilter>("all");
  const [activeStageId, setActiveStageId] = useState<number>(STORY_STAGES[0].id);
  const [paused, setPaused] = useState(false);
  const [transform, setTransform] = useState("");
  const sceneHtml = useMemo(() => ({ __html: SCENE_MARKUP }), []);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) {
      lastFrameMsRef.current = null;
    }
  }, [paused]);

  const computeZoom = useCallback((h: Hotspot) => {
    const plane = planeRef.current;
    if (!plane) return "";
    const W = plane.clientWidth;
    const H = plane.clientHeight;
    if (W <= 0 || H <= 0) return "";
    const s = h.z;
    const { left, top } = toViewportCoords(h);
    const px = (left / 100) * W;
    const py = (top / 100) * H + (24 * W) / VB.w;
    const tx = Math.min(0, Math.max(W - s * W, W / 2 - s * px));
    const ty = Math.min(0, Math.max(H - s * H, H / 2 - s * py));
    return `translate(${tx}px,${ty}px) scale(${s})`;
  }, []);

  const getSvg = useCallback(() => {
    if (!svgRef.current) {
      svgRef.current = worldRef.current?.querySelector("svg") ?? null;
    }
    return svgRef.current;
  }, []);

  const seekTo = useCallback(
    (rawTime: number) => {
      let t = rawTime;
      if (t < 0) t = 0;
      if (t >= STORY_DURATION_SECONDS) t = STORY_DURATION_SECONDS - 0.001;
      simTimeRef.current = t;
      lastSvgTimeRef.current = t;
      frozenSvgFramesRef.current = 0;

      const svg = getSvg();
      if (!svg?.setCurrentTime) return;
      try {
        svg.setCurrentTime(t);
      } catch {
        // Ignore browsers without SMIL seek support
      }
    },
    [getSvg]
  );

  const show = useCallback(
    (h: Hotspot) => {
      const stage = STORY_STAGES.find((item) => item.id === h.id);
      if (stage) {
        seekTo(stage.start);
        setActiveStageId(stage.id);
      }
      setCurrent(h);
      setTransform(computeZoom(h));
    },
    [computeZoom, seekTo]
  );

  const hide = useCallback(() => {
    pendingScrollRef.current = false;
    setCurrent(null);
    setTransform("");
  }, []);

  const goToStageOffset = useCallback(
    (delta: -1 | 1) => {
      const svg = getSvg();
      let t = simTimeRef.current;
      if (svg?.getCurrentTime) {
        try {
          const svgT = svg.getCurrentTime() % STORY_DURATION_SECONDS;
          if (Number.isFinite(svgT) && frozenSvgFramesRef.current < 10) {
            t = svgT;
          }
        } catch {
          // Use software clock fallback
        }
      }
      const cur = getStageAtTime(t);
      const nextIndex =
        (cur.id - 1 + delta + STORY_STAGES.length) % STORY_STAGES.length;
      const target = STORY_STAGES[nextIndex];
      seekTo(target.start);
      setActiveStageId(target.id);
      if (currentRef.current) {
        const hotspot = HOTSPOTS.find((h) => h.id === target.id);
        if (hotspot) {
          setCurrent(hotspot);
          setTransform(computeZoom(hotspot));
        }
      }
    },
    [computeZoom, getSvg, seekTo]
  );

  useEffect(() => {
    const svg = getSvg();
    if (!svg) return;
    try {
      svg.unpauseAnimations?.();
      svg.setCurrentTime?.(0);
    } catch {
      // Ignore browsers without SMIL timing controls
    }
  }, [getSvg]);

  useEffect(() => {
    const svg = getSvg();
    if (!svg) return;
    try {
      if (paused) {
        svg.pauseAnimations?.();
      } else {
        svg.unpauseAnimations?.();
      }
    } catch {
      // Ignore browsers without SMIL timing controls
    }
  }, [getSvg, paused]);

  useEffect(() => {
    let rafId = 0;

    const tick = (nowMs: number) => {
      const svg = getSvg();
      const dt =
        lastFrameMsRef.current !== null
          ? Math.min(0.25, Math.max(0, (nowMs - lastFrameMsRef.current) / 1000))
          : 0;
      lastFrameMsRef.current = nowMs;

      let t = simTimeRef.current;
      let usedSmil = false;

      if (svg?.getCurrentTime) {
        try {
          const rawSvgT = svg.getCurrentTime();
          if (Number.isFinite(rawSvgT)) {
            const modSvgT = rawSvgT % STORY_DURATION_SECONDS;
            if (lastSvgTimeRef.current !== null && Math.abs(modSvgT - lastSvgTimeRef.current) < 0.0001) {
              frozenSvgFramesRef.current += 1;
            } else {
              frozenSvgFramesRef.current = 0;
            }
            lastSvgTimeRef.current = modSvgT;

            // Use SMIL clock when actively advancing or paused; otherwise use rAF fallback
            if (pausedRef.current || frozenSvgFramesRef.current < 10) {
              t = modSvgT;
              simTimeRef.current = t;
              usedSmil = true;
            }
          }
        } catch {
          // Fall back to software clock
        }
      }

      if (!usedSmil && !pausedRef.current) {
        t = (simTimeRef.current + dt) % STORY_DURATION_SECONDS;
        simTimeRef.current = t;
      }

      const zoomed = currentRef.current;
      if (zoomed) {
        const zStage = STORY_STAGES[zoomed.id - 1];
        if (zStage && (t >= zStage.end || t < zStage.start)) {
          seekTo(zStage.start);
          t = zStage.start;
        }
      }

      const cur = getStageAtTime(t);
      const elapsed = Math.max(0, t - cur.start);
      const span = Math.max(0.001, cur.end - cur.start);
      const frac = Math.min(1, elapsed / span);

      setActiveStageId((prev) => (prev === cur.id ? prev : cur.id));

      for (let i = 0; i < STORY_STAGES.length; i += 1) {
        const fill = stepFillRefs.current[i];
        if (!fill) continue;
        const sid = STORY_STAGES[i].id;
        if (sid < cur.id) {
          fill.style.width = "100%";
        } else if (sid === cur.id) {
          fill.style.width = `${frac * 100}%`;
        } else {
          fill.style.width = "0%";
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [getSvg, seekTo]);

  useEffect(() => {
    if (current && pendingScrollRef.current) {
      pendingScrollRef.current = false;
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [current]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hide();
        return;
      }

      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName))
      ) {
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToStageOffset(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToStageOffset(1);
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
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
  }, [current, computeZoom, goToStageOffset, hide]);

  const activeStage =
    STORY_STAGES.find((stage) => stage.id === activeStageId) ?? STORY_STAGES[0];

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
            Watch all 12 systems run across an 84-second site workflow. Hover any point for its name, or select a step to inspect it up close.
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
                dangerouslySetInnerHTML={sceneHtml}
              />

              {HOTSPOTS.map((h) => {
                const isDim = activeZone !== "all" && h.zone !== activeZone;
                const isStageActive = activeStageId === h.id && !current;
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
                    } ${isStageActive ? styles.pinActive : ""}`}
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
              const isSelected = current?.id === h.id;
              const isStageActive = !current && activeStageId === h.id;
              const isDim = activeZone !== "all" && h.zone !== activeZone;
              return (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    pendingScrollRef.current = true;
                    show(h);
                  }}
                  className={`interactive snap-start shrink-0 min-h-[44px] px-3.5 py-2 rounded-full border text-sm font-medium whitespace-nowrap transition-colors ${
                    isSelected || isStageActive
                      ? "bg-[#15803d] border-[#15803d] text-white shadow-xs"
                      : "bg-white border-[#CBD8CD] text-slate-900 hover:bg-[#E3EBE4]"
                  } ${isDim && !isSelected ? "opacity-45" : ""}`}
                >
                  {`${h.id} ${h.title}`}
                </button>
              );
            })}
          </div>

          {/* Story Playback Caption, 12-Step Timeline & Transport Controls */}
          <div className="mt-4 space-y-2.5">
            <p
              aria-live="polite"
              className="text-center text-xs sm:text-sm text-slate-700 font-medium min-h-[20px]"
            >
              <span className="font-bold text-green-700 mr-1.5">
                {`${activeStage.id} / ${STORY_STAGES.length}`}
              </span>
              <span>{`${activeStage.title}: ${activeStage.caption}`}</span>
            </p>

            <div
              className="flex gap-1"
              role="group"
              aria-label="Workflow timeline stages"
            >
              {STORY_STAGES.map((stage, index) => {
                const isDone = stage.id < activeStageId;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    title={`${stage.id}. ${stage.title}`}
                    aria-label={`Jump to stage ${stage.id}: ${stage.title}`}
                    onClick={() => {
                      seekTo(stage.start);
                      setActiveStageId(stage.id);
                      if (current) {
                        const hotspot = HOTSPOTS.find((h) => h.id === stage.id);
                        if (hotspot) {
                          setCurrent(hotspot);
                          setTransform(computeZoom(hotspot));
                        }
                      }
                    }}
                    className="interactive relative flex-1 h-2 rounded-full bg-[#E3EBE4] border border-[#CBD8CD] overflow-hidden p-0 cursor-pointer"
                  >
                    <span
                      ref={(el) => {
                        stepFillRefs.current[index] = el;
                      }}
                      style={{ width: isDone ? "100%" : "0%" }}
                      className="block h-full bg-[#15803d] transition-[width] duration-100 ease-linear"
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-3 pt-0.5">
              <button
                type="button"
                onClick={() => goToStageOffset(-1)}
                className="interactive inline-flex items-center gap-1 text-xs sm:text-sm font-medium px-3.5 py-1.5 rounded-lg border border-[#CBD8CD] bg-[#E3EBE4] text-slate-900 hover:bg-[#15803d] hover:text-white hover:border-[#15803d] transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                type="button"
                aria-pressed={paused}
                onClick={() => setPaused((p) => !p)}
                className="interactive inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-4 py-1.5 rounded-lg border border-[#CBD8CD] bg-[#E3EBE4] text-slate-900 hover:bg-[#15803d] hover:text-white hover:border-[#15803d] transition-colors"
              >
                {paused ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Play
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => goToStageOffset(1)}
                className="interactive inline-flex items-center gap-1 text-xs sm:text-sm font-medium px-3.5 py-1.5 rounded-lg border border-[#CBD8CD] bg-[#E3EBE4] text-slate-900 hover:bg-[#15803d] hover:text-white hover:border-[#15803d] transition-colors"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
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
