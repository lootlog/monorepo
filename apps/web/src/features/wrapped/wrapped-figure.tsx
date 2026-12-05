import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { LOOT_RARITY_COLORS } from "@lootlog/ui/lib/item-rarity-colors";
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

  if (figure.kind === "months") {
    return (
      <div className="months" aria-hidden="true">
        {figure.months.map((month) => (
          <div
            key={month.month}
            data-peak={month.isPeak}
            style={share(month.share)}
          >
            <i />
            <span>{month.label}</span>
          </div>
        ))}
      </div>
    );
  }

  if (figure.kind === "rarity") {
    return (
      <dl className="rarity">
        {figure.cells.map((cell) => (
          <div
            key={cell.rarity}
            style={cssVariables({ "--tint": LOOT_RARITY_COLORS[cell.rarity] })}
          >
            <dt>{cell.label}</dt>
            <dd>{formatWrappedCount(cell.value)}</dd>
          </div>
        ))}
      </dl>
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
