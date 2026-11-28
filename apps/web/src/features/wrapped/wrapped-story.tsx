import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { clamp } from "es-toolkit";
import {
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { useEventListener } from "usehooks-ts";
import { useWrappedEffects } from "./effects/use-wrapped-effects";
import type { CssVariables } from "./styles/style-slide";
import { STYLE_SLIDES } from "./styles/style-slides";
import { WrappedProgress } from "./wrapped-progress";
import type { WrappedSlide } from "./wrapped-slide";
import { WrappedStyleSheet } from "./wrapped-style-sheet";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import { posterColors } from "./wrapped-styles";
import "./wrapped.css";

type Playhead = {
  index: number;
  previous: number | null;
  origin: { x: number; y: number } | null;
};

const BURST_OUTLINE = `polygon(${Array.from({ length: 36 }, (_, corner) => {
  const radius = corner % 2 ? 50 : 42;
  const angle = (corner / 36) * Math.PI * 2;

  return `${(50 + radius * Math.cos(angle)).toFixed(1)}% ${(50 + radius * Math.sin(angle)).toFixed(1)}%`;
}).join(",")})`;

const BACK_ZONE = 0.33;

const isControl = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest("a, button, input, .sheet") !== null;

export const WrappedStory = ({
  slides,
  style,
  year,
  close,
  finale,
  onStyleChange,
}: {
  slides: readonly [WrappedSlide, ...WrappedSlide[]];
  style: WrappedStyle;
  year: number;
  close: ReactNode;
  finale: ReactNode;
  onStyleChange?: (style: WrappedStyle) => void;
}) => {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const sheetId = useId();
  const styleTriggerRef = useRef<HTMLButtonElement>(null);

  const [playhead, setPlayhead] = useState<Playhead>({
    index: 0,
    previous: null,
    origin: null,
  });

  const [isHeld, setIsHeld] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const index = Math.min(playhead.index, slides.length - 1);
  const slide = slides[index] ?? slides[0];
  const isPaused = isHeld || isSheetOpen || reducedMotion;
  const Slide = STYLE_SLIDES[style];

  const { stageRef, canvasRef, onPointerMove, onPointerLeave } =
    useWrappedEffects(
      {
        style,
        rarity: slide.rarity,
        isFinale: slide.id === "finale",
        hasReels: !slide.headline.isTitle,
      },
      slide.id,
      isPaused,
    );

  const closeSheet = () => {
    setIsSheetOpen(false);
    styleTriggerRef.current?.focus();
  };

  const go = (step: number, origin: Playhead["origin"] = null) => {
    setPlayhead((current) => {
      const from = Math.min(current.index, slides.length - 1);
      const next = clamp(from + step, 0, slides.length - 1);

      return next === from ? current : { index: next, previous: from, origin };
    });
  };

  const handleStageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isControl(event.target)) return;

    if (isSheetOpen) {
      closeSheet();

      return;
    }

    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;

    go(x < BACK_ZONE ? -1 : 1, { x, y });
  };

  useEventListener("keydown", (event) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;

    if (event.key === "Escape" && isSheetOpen) closeSheet();

    if (event.key === "ArrowRight") go(1);

    if (event.key === "ArrowLeft") go(-1);

    if (event.key === " " && !reducedMotion && !isControl(event.target)) {
      event.preventDefault();
      setIsHeld((held) => !held);
    }
  });

  const stageStyle: CssVariables = {
    "--burst": BURST_OUTLINE,
    ...(playhead.origin && {
      "--wx": `${playhead.origin.x * 100}%`,
      "--wy": `${playhead.origin.y * 100}%`,
    }),
    ...(style === "poster" &&
      playhead.previous !== null && {
        background: posterColors(playhead.previous).background,
      }),
  };

  return (
    <div className="wrapped">
      <div className="wrap">
        <div
          ref={stageRef}
          className="stage"
          role="group"
          aria-label={t("wrapped.stageLabel", { year })}
          data-paused={isPaused}
          style={stageStyle}
          onClick={handleStageClick}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          <div className="topbar">
            {close}
            <span className="gap" />
            {!reducedMotion && (
              <button
                type="button"
                className="pill"
                aria-label={t(
                  isHeld ? "wrapped.controls.resume" : "wrapped.controls.pause",
                )}
                onClick={() => setIsHeld(!isHeld)}
              >
                <span aria-hidden="true">{isHeld ? "▶" : "❚❚"}</span>
              </button>
            )}
            {onStyleChange && (
              <button
                ref={styleTriggerRef}
                type="button"
                className="pill"
                aria-haspopup="dialog"
                aria-expanded={isSheetOpen}
                aria-controls={isSheetOpen ? sheetId : undefined}
                onClick={() => setIsSheetOpen(!isSheetOpen)}
              >
                {t("wrapped.controls.changeStyle")}
              </button>
            )}
          </div>
          <button
            type="button"
            className="nav prev"
            disabled={index === 0}
            onClick={() => go(-1)}
          >
            {t("wrapped.controls.previous")}
          </button>
          <button
            type="button"
            className="nav next"
            disabled={index === slides.length - 1}
            onClick={() => go(1)}
          >
            {t("wrapped.controls.next")}
          </button>
          <Slide
            key={`${style}:${slide.id}`}
            slide={slide}
            index={index}
            total={slides.length}
            year={year}
            finale={slide.id === "finale" ? finale : null}
          />
          <canvas ref={canvasRef} className="fx" aria-hidden="true" />
          <WrappedProgress
            key={`progress:${style}:${slide.id}`}
            current={index}
            total={slides.length}
            onElapsed={() => {
              if (!isPaused) go(1);
            }}
          />
          <p className="sr" aria-live="polite">
            {t("wrapped.controls.progress", {
              current: index + 1,
              total: slides.length,
              title: slide.title,
            })}
          </p>
          {isSheetOpen && onStyleChange && (
            <WrappedStyleSheet
              id={sheetId}
              selected={style}
              onSelect={(next) => {
                closeSheet();
                onStyleChange(next);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
