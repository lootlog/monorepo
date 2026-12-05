import { useCountUp } from "../use-count-up";
import { WrappedEmphasis } from "../wrapped-emphasis";
import { WrappedFigure } from "../wrapped-figure";
import type { NumberScreen as NumberScreenData } from "../wrapped-screen";

const lengthOf = (text: string) => {
  if (text.length <= 3) return "s";

  if (text.length <= 6) return "m";

  return text.length <= 9 ? "l" : "x";
};

export const NumberScreen = ({ screen }: { screen: NumberScreenData }) => {
  const shown = useCountUp(screen.headline);

  return (
    <div className="text">
      <p className="lead">{screen.lead}</p>
      <h2 className="huge" data-len={lengthOf(screen.headline.text)}>
        <span aria-hidden="true">{shown}</span>
        <span className="sr">{screen.headline.text}</span>
      </h2>
      {screen.unit && <p className="lead">{screen.unit}</p>}
      {screen.sub && (
        <p className="sub">
          <WrappedEmphasis text={screen.sub} />
        </p>
      )}
      {screen.figure && <WrappedFigure figure={screen.figure} />}
      {screen.roast && <p className="roast">{screen.roast}</p>}
    </div>
  );
};
