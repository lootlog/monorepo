import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { clamp } from "es-toolkit";
import { useState, type MouseEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useEventListener } from "usehooks-ts";
import { WrappedProgress } from "./wrapped-progress";
import {
  SCREEN_SECONDS,
  type WrappedChapter,
  type WrappedScreen,
} from "./wrapped-screen";
import { WrappedScreenView } from "./wrapped-screen-view";
import "./wrapped.css";

const BACK_ZONE = 0.3;

type Shift = "chapter" | "step" | "count";

type Turn =
  | "none"
  | "iris"
  | "sweep"
  | "drop"
  | "slash"
  | "depth"
  | "push"
  | "doors"
  | "bloom";

const CHAPTER_TURN: Record<WrappedChapter, Turn> = {
  intro: "iris",
  loots: "iris",
  legends: "sweep",
  unlucky: "drop",
  kills: "slash",
  roster: "doors",
  online: "depth",
  people: "push",
  pvp: "doors",
  awards: "push",
  standing: "depth",
  finale: "iris",
};

type Story = {
  position: number;
  leaving: number | null;
  direction: "forward" | "back";
  shift: Shift;
  turn: Turn;
};

const shiftBetween = (from: WrappedScreen, to: WrappedScreen): Shift => {
  if (from.chapter !== to.chapter) return "chapter";

  return from.kind === "reveal" && to.kind === "reveal" ? "count" : "step";
};

const isControl = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest("a, button, input, .controls") !== null;

export const WrappedStory = ({
  screens,
  year,
  close,
  finale,
}: {
  screens: readonly [WrappedScreen, ...WrappedScreen[]];
  year: number;
  close: ReactNode;
  finale: ReactNode;
}) => {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();

  const [story, setStory] = useState<Story>({
    position: 0,
    leaving: null,
    direction: "forward",
    shift: "chapter",
    turn: "iris",
  });

  const [isHeld, setIsHeld] = useState(false);
  const last = screens.length - 1;
  const index = Math.min(story.position, last);
  const screen = screens[index] ?? screens[0];
  const left = story.leaving === null ? undefined : screens[story.leaving];
  const isPaused = isHeld || reducedMotion;

  const layers = [
    ...(left && left.id !== screen.id
      ? [{ shown: left, phase: "out" as const }]
      : []),
    { shown: screen, phase: "in" as const },
  ];

  const go = (step: number) => {
    setStory((current) => {
      const from = Math.min(current.position, last);
      const to = clamp(from + step, 0, last);
      const origin = screens[from];
      const target = screens[to];

      if (to === from || !origin || !target) return current;

      const shift = shiftBetween(origin, target);
      const stepTurn = target.kind === "title" ? "bloom" : "none";

      return {
        position: to,
        leaving: reducedMotion ? null : from,
        direction: to > from ? "forward" : "back",
        shift,
        turn: shift === "chapter" ? CHAPTER_TURN[target.chapter] : stepTurn,
      };
    });
  };

  const handleStageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isControl(event.target)) return;

    const box = event.currentTarget.getBoundingClientRect();

    go((event.clientX - box.left) / box.width < BACK_ZONE ? -1 : 1);
  };

  useEventListener("keydown", (event) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;

    if (event.key === "ArrowRight") go(1);

    if (event.key === "ArrowLeft") go(-1);

    if (event.key === " " && !reducedMotion && !isControl(event.target)) {
      event.preventDefault();
      setIsHeld((held) => !held);
    }
  });

  return (
    <div className="wrapped" data-tone={screen.tone}>
      <div className="wrap">
        <div
          className="stage"
          role="group"
          aria-label={t("wrapped.stageLabel", { year })}
          data-paused={isPaused}
          data-dir={story.direction}
          onClick={handleStageClick}
        >
          <WrappedProgress
            key={`progress:${screen.id}`}
            current={index}
            total={screens.length}
            seconds={SCREEN_SECONDS[screen.kind]}
            onElapsed={() => {
              if (!isPaused) go(1);
            }}
          />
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
            disabled={index === screens.length - 1}
            onClick={() => go(1)}
          >
            {t("wrapped.controls.next")}
          </button>
          {layers.map(({ shown, phase }) => (
            <div
              className="screen"
              key={shown.id}
              data-kind={shown.kind}
              data-tone={shown.tone}
              data-phase={phase}
              data-shift={story.shift}
              data-turn={story.turn}
              inert={phase === "out"}
              onAnimationEnd={(event) => {
                if (phase === "out" && event.target === event.currentTarget) {
                  setStory((current) => ({ ...current, leaving: null }));
                }
              }}
            >
              <WrappedScreenView
                screen={shown}
                finale={shown.kind === "title" ? finale : null}
              />
            </div>
          ))}
          <p className="sr" aria-live="polite">
            {t("wrapped.controls.progress", {
              current: index + 1,
              total: screens.length,
              title: screen.label,
            })}
          </p>
        </div>
      </div>
    </div>
  );
};
