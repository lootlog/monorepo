import { WrappedSlideBody } from "../wrapped-slide-body";
import { headlineLength, slideDensity } from "../wrapped-slides";
import type { StyleSlideProps } from "./style-slide";

const titleLines = (text: string) => {
  const words = text.split(" ");
  const half = Math.ceil(words.length / 2);

  return [words.slice(0, half).join(" "), words.slice(half).join(" ")].filter(
    (line) => line.length > 0,
  );
};

export const StarsSlide = ({ slide, finale }: StyleSlideProps) => {
  const lines = slide.headline.isTitle
    ? titleLines(slide.headline.text)
    : [slide.headline.text];

  const [firstLine = ""] = lines;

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
      >
        {lines.map((line, position) => (
          <span key={line}>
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
