import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { cssVariables } from "./css-variables";
import type { WrappedFigure as Figure } from "./wrapped-screen";

const HOUR_MARKS = [0, 6, 12, 18];

const share = (value: number) => cssVariables({ "--share": value });

export const WrappedFigure = ({ figure }: { figure: Figure }) => {
  if (figure.kind === "crowd") {
    return (
      <div className="crowd" aria-hidden="true">
        <i />
      </div>
    );
  }

  if (figure.kind === "hours") {
    return (
      <div className="hours" aria-hidden="true">
        <div>
          {figure.hours.map((value, hour) => (
            <i key={hour} style={share(value)} />
          ))}
        </div>
        <p>
          {HOUR_MARKS.map((hour) => (
            <span key={hour}>{hour}:00</span>
          ))}
        </p>
      </div>
    );
  }

  const longest = Math.max(...figure.bars.map((bar) => bar.value), 1);

  return (
    <dl className="bars">
      {figure.bars.map((bar) => (
        <div key={bar.label} style={share(bar.value / longest)}>
          <dt>{bar.label}</dt>
          <dd>{formatWrappedCount(bar.value)}</dd>
        </div>
      ))}
    </dl>
  );
};
