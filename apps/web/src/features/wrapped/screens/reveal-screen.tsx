import { artUrl } from "../wrapped-art-url";
import { WrappedEmphasis } from "../wrapped-emphasis";
import type { RevealScreen as Reveal } from "../wrapped-screen";
import { RevealScene } from "./reveal-scene";

export const RevealScreen = ({ screen }: { screen: Reveal }) => (
  <div className={screen.isBest ? "reveal best" : "reveal"}>
    {screen.art && (
      <img
        className="aura"
        src={artUrl(screen.art)}
        alt=""
        aria-hidden="true"
      />
    )}
    <div className="art">
      {screen.rank !== undefined && (
        <span className="rank" aria-hidden="true">
          {screen.rank}
        </span>
      )}
      {screen.art && (
        <RevealScene art={screen.art} companion={screen.companion} />
      )}
    </div>
    <div className="copy">
      <p className="place">{screen.place}</p>
      <h2 className="name">{screen.name}</h2>
      <p className="line">
        <WrappedEmphasis text={screen.line} />
      </p>
      {screen.facts.length > 0 && (
        <dl className="facts">
          {screen.facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {screen.roast && <p className="roast">{screen.roast}</p>}
    </div>
  </div>
);
