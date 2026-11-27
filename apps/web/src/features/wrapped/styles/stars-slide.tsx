import { WrappedSlideBody } from "../wrapped-slide-body";
import { headlineFit, headlineLength, slideDensity } from "../wrapped-slide";
import type { CssVariables, StyleSlideProps } from "./style-slide";

const MAX_TITLE_LINE = 11;

const wrapWords = (words: readonly string[]) => {
  const lines: string[] = [];

  for (const word of words) {
    const last = lines[lines.length - 1];

    if (last !== undefined && `${last} ${word}`.length <= MAX_TITLE_LINE) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }

  return lines;
};

const titleLines = (text: string) => {
  const words = text.split(" ").filter((word) => word.length > 0);
  const half = Math.ceil(words.length / 2);

  const halves = [
    words.slice(0, half).join(" "),
    words.slice(half).join(" "),
  ].filter((line) => line.length > 0);

  return halves.every((line) => line.length <= MAX_TITLE_LINE)
    ? halves
    : wrapWords(words);
};

export const StarsSlide = ({ slide, finale }: StyleSlideProps) => {
  const lines = slide.headline.isTitle
    ? titleLines(slide.headline.text)
    : [slide.headline.text];

  const [firstLine = ""] = lines;

  const fit: CssVariables = {
    "--fit": headlineFit(slide.headline, MAX_TITLE_LINE),
  };

  return (
    <section className={`s g${slideDensity(slide)}`}>
      <i className="aur a1" />
      <i className="aur a2" />
      <i className="aur a3" />
      <h2 className="sr">{slide.title}</h2>
      <p className="kicker">{slide.kicker}</p>
      <div
        className="num"
        data-len={
          slide.headline.isTitle
            ? "t"
            : headlineLength({ ...slide.headline, text: firstLine })
        }
        data-stars={lines.join("|")}
        style={fit}
      >
        {lines.map((line, position) => (
          <span key={`${position}:${line}`}>
            {position > 0 && <br />}
            {line}
          </span>
        ))}
      </div>
      <p className="unit">{slide.unit}</p>
      <WrappedSlideBody slide={slide} finale={finale} />
      <p className="roast">{slide.roast}</p>
    </section>
  );
};
