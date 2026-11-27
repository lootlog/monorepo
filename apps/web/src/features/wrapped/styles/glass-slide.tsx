import { WrappedNumber } from "../wrapped-number";
import { WrappedSlideBody } from "../wrapped-slide-body";
import { slideDensity } from "../wrapped-slides";
import { buildGlassShards, type GlassShard } from "./glass-shards";
import type { CssVariables, StyleSlideProps } from "./style-slide";

const shardStyle = (shard: GlassShard): CssVariables => ({
  "--d": shard.delay,
  "--dx": shard.offsetX,
  "--dy": shard.offsetY,
  "--rot": shard.rotation,
});

export const GlassSlide = ({ slide, index, finale }: StyleSlideProps) => (
  <section className={`s w r-${slide.rarity}${slideDensity(slide)}`}>
    <h2 className="sr">{slide.title}</h2>
    <div className="win">
      <svg
        className="glass"
        viewBox="0 0 90 150"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {buildGlassShards(index, slide.rarity).map((shard) => (
          <polygon
            key={shard.points}
            points={shard.points}
            fill={shard.fill}
            style={shardStyle(shard)}
          />
        ))}
      </svg>
      <i className="rays" />
      <div className="lead">
        <p className="kicker">{slide.kicker}</p>
        <WrappedNumber headline={slide.headline} />
        <p className="unit">{slide.unit}</p>
      </div>
    </div>
    <WrappedSlideBody slide={slide} finale={finale} />
    <p className="roast">{slide.roast}</p>
  </section>
);
