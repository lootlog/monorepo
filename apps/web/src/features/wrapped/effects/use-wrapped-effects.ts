import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { useEffect, useRef, type PointerEvent } from "react";
import {
  createWrappedEffects,
  type WrappedEffects,
  type WrappedScene,
} from "./wrapped-effects";

export const useWrappedEffects = (
  scene: WrappedScene,
  sceneKey: string,
  isPaused: boolean,
) => {
  const reducedMotion = usePrefersReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const effectsRef = useRef<WrappedEffects | null>(null);
  const { style, rarity, isFinale, hasReels } = scene;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- owns the particle canvas and its animation loop while the stage is mounted
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;

    if (reducedMotion || !stage || !canvas) return;

    const effects = createWrappedEffects(stage, canvas);

    effectsRef.current = effects;

    return () => {
      effects.destroy();
      effectsRef.current = null;
    };
  }, [reducedMotion]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- starts the canvas effects of the slide that was just rendered
  useEffect(() => {
    effectsRef.current?.show({ style, rarity, isFinale, hasReels });
  }, [style, rarity, isFinale, hasReels, sceneKey, reducedMotion]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- freezes and resumes the canvas animation loop with the story's pause state
  useEffect(() => {
    effectsRef.current?.setPaused(isPaused);
  }, [isPaused, reducedMotion]);

  return {
    stageRef,
    canvasRef,
    onPointerMove: (event: PointerEvent) =>
      effectsRef.current?.movePointer(event.clientX, event.clientY),
    onPointerLeave: () => effectsRef.current?.releasePointer(),
  };
};
