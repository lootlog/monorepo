import { LootlogMark } from "@lootlog/ui/components/lootlog-mark";
import { SakuraSpinner } from "./sakura-spinner";

export function SakuraBloom() {
  return (
    <span
      aria-hidden="true"
      className="sakura-bloom relative mx-auto grid h-24 w-48 place-items-center text-primary"
    >
      <svg
        className="absolute inset-0 size-full"
        viewBox="0 0 160 80"
        fill="none"
      >
        <path
          className="sakura-twig"
          pathLength="1"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2"
          d="M6 69Q27 57 43 57T77 43M32 58Q41 52 42 45M51 56L64 58"
        />
        <path
          className="sakura-bud"
          d="M42 45Q35 36 45 35Q50 42 42 45ZM63 58Q70 52 74 60Q69 66 63 58Z"
          fill="currentColor"
        />
      </svg>
      <SakuraSpinner className="sakura-flower absolute size-12" />
      <SakuraSpinner orbit className="sakura-orbit absolute size-20" />
      <LootlogMark className="sakura-mark absolute size-12" />
    </span>
  );
}
