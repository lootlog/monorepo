import { parseMsToTime } from "@lootlog/datetime";
import { subscribeClock } from "@/hooks/ui/use-now";

type CountdownLabelProps = {
  className?: string;
  title?: string;
  remainingMs: (epoch: number) => number;
};

export const CountdownLabel = ({
  className,
  title,
  remainingMs,
}: CountdownLabelProps) => (
  <span
    className={className}
    title={title}
    ref={(element) => {
      if (!element) return;
      const text = document.createTextNode("");
      element.replaceChildren(text);

      return subscribeClock(1_000, (epoch) => {
        const label = parseMsToTime(remainingMs(epoch));

        if (text.data !== label) text.data = label;
      });
    }}
  />
);
