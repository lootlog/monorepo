import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import type { ReactNode } from "react";
import type { CssVariables } from "./styles/style-slide";
import { formatHour } from "./wrapped-format";
import type { WrappedSlide } from "./wrapped-slide";

const HOUR_MARKS = [0, 6, 12, 18, 23];

const variables = (values: CssVariables) => values;

export const WrappedSlideBody = ({
  slide,
  finale,
}: {
  slide: WrappedSlide;
  finale: ReactNode;
}) => {
  const longestBar = Math.max(...slide.bars.map((bar) => bar.value), 1);

  return (
    <>
      {slide.hours.length > 0 && (
        <div aria-hidden="true">
          <div className="hours">
            {slide.hours.map((share, hour) => (
              <i
                key={formatHour(hour)}
                style={variables({ "--h": share, "--i": hour })}
              />
            ))}
          </div>
          <div className="hlab">
            {HOUR_MARKS.map((hour) => (
              <span key={hour}>{formatHour(hour)}</span>
            ))}
          </div>
        </div>
      )}
      {slide.bars.length > 0 && (
        <ol className="bars">
          {slide.bars.map((bar, position) => (
            <li
              key={`${position}:${bar.label}`}
              style={variables({
                "--w": bar.value / longestBar,
                "--i": position,
              })}
            >
              <span>{bar.label}</span>
              <span>{formatWrappedCount(bar.value)}</span>
            </li>
          ))}
        </ol>
      )}
      {slide.rows.length > 0 && (
        <dl className="rows">
          {slide.rows.map((row, position) => (
            <div
              key={row.label}
              className={row.rarity ? `row r-${row.rarity}` : "row"}
              style={variables({ "--i": position })}
            >
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {finale}
    </>
  );
};
