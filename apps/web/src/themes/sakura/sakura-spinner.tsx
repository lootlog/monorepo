import { observeDecoration } from "./observe-decoration";
import { cn } from "cn";

const petals = [0, 72, 144, 216, 288];

export function SakuraSpinner({
  className,
  orbit = false,
}: {
  className?: string;
  orbit?: boolean;
}) {
  return (
    <svg
      ref={observeDecoration}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      aria-hidden="true"
      className={cn("sakura-spinner", className)}
      fill="currentColor"
    >
      {petals.map((angle, index) => (
        <g key={angle} transform={`rotate(${angle} 12 12)`}>
          <path
            d={
              orbit
                ? "M12 3.7Q9 1.9 11.6 .8L12.2 1.4 13 .9Q14.3 3 12 3.7Z"
                : "M12 9.9C9.7 8.6 7 3.9 10 1L12 2.4 14 1C17 3.9 14.3 8.6 12 9.9Z"
            }
            style={{ animationDelay: `${index * 190 - 950}ms` }}
          />
        </g>
      ))}
      {!orbit && (
        <circle cx="12" cy="12" r="1.6" fill="var(--sakura-lantern)" />
      )}
    </svg>
  );
}
