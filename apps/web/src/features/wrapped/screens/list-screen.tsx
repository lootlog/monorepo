import { WrappedArt } from "../wrapped-art";
import type { ListScreen as List } from "../wrapped-screen";

export const ListScreen = ({ screen }: { screen: List }) => {
  const hasArt = screen.isRanked && screen.rows.some((row) => row.art);
  const hasMark = screen.rows.some((row) => row.isMarked);
  const Rows = screen.isRanked ? "ol" : "ul";

  return (
    <div className="listing">
      <h2 className="heading">{screen.title}</h2>
      <Rows
        className="rows"
        data-ranked={screen.isRanked}
        data-art={hasArt}
        data-marked={hasMark}
      >
        {screen.rows.map((row, index) => (
          <li
            key={`${row.label}:${row.value}`}
            data-mark={row.isMarked}
            data-aside={!screen.isRanked && Boolean(row.art)}
          >
            {screen.isRanked && (
              <span className="no" aria-hidden="true">
                {index + 1}
              </span>
            )}
            {hasArt && (
              <span className="thumb">
                {row.art && <WrappedArt art={row.art} className="pic" />}
              </span>
            )}
            <span className="what">{row.label}</span>
            <span className="val">{row.value}</span>
            {!screen.isRanked && row.art && (
              <span className="thumb">
                <WrappedArt art={row.art} className="pic" />
              </span>
            )}
          </li>
        ))}
      </Rows>
      {screen.footer && <p className="foot">{screen.footer}</p>}
      {screen.roast && <p className="roast">{screen.roast}</p>}
    </div>
  );
};
