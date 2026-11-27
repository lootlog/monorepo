import { headlineLength, type WrappedHeadline } from "../wrapped-slides";
import type { CssVariables } from "./style-slide";

const SPINS = 20;

const reelStyle = (stop: number, position: number): CssVariables => ({
  "--n": stop,
  "--i": position,
});

export const CasinoReels = ({ headline }: { headline: WrappedHeadline }) => {
  const symbols = [...headline.text];

  const reelPositions = symbols.map(
    (_, index) =>
      symbols.slice(0, index).filter((symbol) => /\d/.test(symbol)).length,
  );

  return (
    <div className="num" data-len={headlineLength(headline)}>
      <span className="sr">{headline.text}</span>
      {symbols.map((symbol, index) => {
        const key = `${index}:${symbol}`;

        if (!/\d/.test(symbol)) {
          return (
            <span key={key} className="sep" aria-hidden="true">
              {symbol.trim()}
            </span>
          );
        }

        const stop = SPINS + Number(symbol);

        return (
          <span key={key} className="reel" aria-hidden="true">
            <span
              className="strip"
              style={reelStyle(stop, reelPositions[index] ?? 0)}
            >
              {Array.from({ length: stop + 1 }, (_, digit) => (
                <b key={digit}>{digit % 10}</b>
              ))}
            </span>
          </span>
        );
      })}
    </div>
  );
};
