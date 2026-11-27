import { WrappedNumber } from "../wrapped-number";
import { WrappedSlideBody } from "../wrapped-slide-body";
import { slideDensity } from "../wrapped-slides";
import { buildRuneRings } from "./rune-rings";
import type { CssVariables, StyleSlideProps } from "./style-slide";

const ring = (order: number): CssVariables => ({ "--i": order });

const turn = (duration: string): CssVariables => ({ "--t": duration });

export const CircleSlide = ({ slide, index, finale }: StyleSlideProps) => {
  const rings = buildRuneRings(index);

  return (
    <section className={`s k r-${slide.rarity}${slideDensity(slide)}`}>
      <h2 className="sr">{slide.title}</h2>
      <p className="kicker">{slide.kicker}</p>
      <div className="circ">
        <svg viewBox="-100 -100 200 200" aria-hidden="true">
          <g className="pop" style={ring(0)}>
            <g className="spin" style={turn("46s")}>
              <circle r="97" />
              <circle r="90" strokeDasharray="1.5 5" />
              {rings.runes.map((rune) => (
                <path
                  key={rune.transform}
                  d={rune.path}
                  transform={rune.transform}
                />
              ))}
              <circle r="77" />
            </g>
          </g>
          <g className="pop" style={ring(1)}>
            <g className="spin rev" style={turn("30s")}>
              {rings.triangles.map((points) => (
                <polygon key={points} points={points} />
              ))}
              {rings.dots.map((dot) => (
                <circle
                  key={`${dot.x}:${dot.y}`}
                  cx={dot.x}
                  cy={dot.y}
                  r="4.5"
                  fill="#0a0714"
                />
              ))}
            </g>
          </g>
          <g className="pop" style={ring(2)}>
            <g className="spin" style={turn("18s")}>
              <circle r="52" strokeDasharray="9 4" />
              <circle r="46" />
              {rings.ticks.map((tick) => (
                <path key={tick} d={tick} />
              ))}
            </g>
          </g>
        </svg>
        <div className="core">
          <WrappedNumber headline={slide.headline} />
        </div>
      </div>
      <p className="unit">{slide.unit}</p>
      <WrappedSlideBody slide={slide} finale={finale} />
      <p className="roast">{slide.roast}</p>
    </section>
  );
};
