import { DestructionFilter } from "./destruction-filter";
import { DestructionParticle } from "./destruction-particle";
import { MagicCircle } from "./magic-circle";
import { DestructionRunes } from "./destruction-runes";
import {
  buttonParticlePositions,
  buttonMagicCirclePositions,
} from "./gremory-button-positions";

export const DestructionOverlay = () => (
  <>
    <DestructionFilter />

    <div
      className="absolute inset-0 pointer-events-none rounded-xl overflow-hidden"
      style={{ opacity: 0.35 }}
    >
      <div
        className="absolute inset-0"
        style={{
          filter: "url(#destruction-glow)",
          background: "rgba(200, 30, 60, 0.3)",
        }}
      />
    </div>

    <div
      className="absolute inset-0 pointer-events-none rounded-xl"
      style={{
        background:
          `radial-gradient(ellipse at 30% 20%, rgba(200, 30, 60, 0.042) 0%, transparent 50%), ` +
          `radial-gradient(ellipse at 70% 80%, rgba(90, 20, 60, 0.035) 0%, transparent 50%), ` +
          `linear-gradient(135deg, rgba(200, 30, 60, 0.021) 0%, rgba(90, 20, 60, 0.014) 50%, rgba(200, 30, 60, 0.021) 100%)`,
      }}
    />

    <div className="absolute inset-0 pointer-events-none rounded-xl overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            `linear-gradient(180deg, rgba(200, 30, 60, 0.035) 0%, transparent 40%), ` +
            `linear-gradient(0deg, rgba(200, 30, 60, 0.035) 0%, transparent 40%), ` +
            `linear-gradient(90deg, rgba(200, 30, 60, 0.028) 0%, transparent 30%), ` +
            `linear-gradient(270deg, rgba(200, 30, 60, 0.028) 0%, transparent 30%)`,
        }}
      />
    </div>

    <DestructionRunes />

    {buttonMagicCirclePositions.map((mc) => (
      <MagicCircle
        key={`${mc.x}:${mc.y}`}
        x={mc.x}
        y={mc.y}
        size={mc.size}
        delay={mc.delay}
      />
    ))}

    {buttonParticlePositions.map((p) => (
      <DestructionParticle
        key={`${p.x}:${p.y}`}
        x={p.x}
        y={p.y}
        size={p.size}
        delay={p.delay}
      />
    ))}
  </>
);
