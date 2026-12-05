import { WrappedArt } from "../wrapped-art";
import type { ListScreen as List } from "../wrapped-screen";

export const ListScreen = ({ screen }: { screen: List }) => {
  const hasArt = screen.rows.some((row) => row.art);
  const Rows = screen.isRanked ? "ol" : "ul";

  return (
    <div className="listing">
      <h2 className="heading">{screen.title}</h2>
      <Rows className="rows" data-ranked={screen.isRanked} data-art={hasArt}>
        {screen.rows.map((row, index) => (
          <li key={`${row.label}:${row.value}`}>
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
          </li>
        ))}
      </Rows>
      {screen.footer && <p className="foot">{screen.footer}</p>}
      {screen.roast && <p className="roast">{screen.roast}</p>}
    </div>
  );
};
