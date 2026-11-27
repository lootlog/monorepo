import {
  headlineFit,
  headlineLength,
  type WrappedHeadline,
} from "../wrapped-slide";
import type { CssVariables } from "./style-slide";

const letterStyle = (position: number): CssVariables => ({ "--i": position });

const wordOffsets = (words: readonly string[]) =>
  words.map((_, index) =>
    words.slice(0, index).reduce((total, word) => total + [...word].length, 0),
  );

export const PosterHeadline = ({ headline }: { headline: WrappedHeadline }) => {
  const words = headline.isTitle ? headline.text.split(" ") : [headline.text];
  const offsets = wordOffsets(words);
  const fit: CssVariables = { "--fit": headlineFit(headline) };

  return (
    <div className="num" data-len={headlineLength(headline)} style={fit}>
      <span className="sr">{headline.text}</span>
      <span aria-hidden="true">
        {words.map((word, wordIndex) => (
          <span key={`${wordIndex}:${word}`}>
            {wordIndex > 0 && " "}
            <span className="wd">
              {[...word].map((letter, letterIndex) => {
                const position = (offsets[wordIndex] ?? 0) + letterIndex;

                return /\s/.test(letter) ? (
                  <b
                    key={position}
                    className="sp"
                    style={letterStyle(position)}
                  >
                    {" "}
                  </b>
                ) : (
                  <b key={position} style={letterStyle(position)}>
                    {letter}
                  </b>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
};
