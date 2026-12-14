import type { ReactNode } from "react";
import { cn } from "cn";

type BuildProgressOrbProps = {
  percent: number;
  children: ReactNode;
};

const ORBITS = [
  "animate-[spin_2.6s_linear_infinite]",
  "animate-[spin_4.2s_linear_infinite_reverse]",
  "animate-[spin_7s_linear_infinite]",
] as const;

export function BuildProgressOrb({ percent, children }: BuildProgressOrbProps) {
  return (
    <div className="relative grid size-52 shrink-0 place-items-center">
      <div
        aria-hidden="true"
        className="absolute inset-6 animate-glow-breathe rounded-full bg-primary/30 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 animate-[spin_3s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,transparent_0%,transparent_65%,color-mix(in_oklab,var(--primary)_70%,transparent)_100%)] [mask:radial-gradient(farthest-side,transparent_calc(100%-3px),#000_calc(100%-2px))]"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className="absolute inset-2 -rotate-90 overflow-visible"
      >
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          strokeWidth="5"
          className="stroke-muted"
        />
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - percent}
          className="stroke-primary drop-shadow-[0_0_6px_var(--primary)] transition-[stroke-dashoffset] duration-700 ease-out"
        />
        <circle
          cx="50"
          cy="50"
          r="36"
          fill="none"
          strokeWidth="0.6"
          strokeDasharray="0.6 3"
          className="origin-center animate-[spin_24s_linear_infinite_reverse] stroke-muted-foreground/50"
        />
      </svg>
      {ORBITS.map((orbit, index) => (
        <span
          key={orbit}
          aria-hidden="true"
          className={cn("absolute", index === 2 ? "inset-1" : "inset-3", orbit)}
        >
          <span
            className={cn(
              "absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_10px_2px_var(--primary)]",
              index === 0 ? "size-2" : "size-1.5 opacity-70",
            )}
          />
        </span>
      ))}
      <div className="relative flex flex-col items-center">{children}</div>
    </div>
  );
}
