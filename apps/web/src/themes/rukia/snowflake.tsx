/* oxlint-disable react-doctor/no-scale-from-zero -- These zero-scale elements are intentional point-origin decorative particles and SVG crystals, never text or controls; the rule explicitly permits point-origin illustration effects. */
import { SnowflakeArms } from "./snowflake-arms";
import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import * as m from "framer-motion/m";

export const Snowflake = ({
  x,
  y,
  size,
  delay,
}: {
  x: string;
  y: string;
  size: number;
  delay: number;
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <m.div
      key={String(prefersReducedMotion)}
      className="absolute pointer-events-none"
      style={{ left: x, top: y, transform: "translate(-50%, -50%)" }}
      initial={{ opacity: 0, scale: 0, rotate: 0 }}
      animate={{
        opacity: 0.5,
        scale: 1,
        rotate: 360,
      }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : {
              opacity: { duration: 0.3, delay },
              scale: { duration: 0.3, delay },
              rotate: { duration: 8, repeat: Infinity, ease: "linear" },
            }
      }
    >
      <svg width={size} height={size} viewBox="0 0 24 24">
        <g fill="none" stroke="rgba(255, 255, 255, 0.7)" strokeWidth="1">
          <SnowflakeArms />
        </g>
      </svg>
    </m.div>
  );
};
