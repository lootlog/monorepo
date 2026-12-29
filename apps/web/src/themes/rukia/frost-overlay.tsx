import { FrostFilter } from "./frost-filter";
import { ScatteredCrystal } from "./scattered-crystal";
import { Snowflake } from "./snowflake";
import { IceCracks } from "./ice-cracks";
import {
  buttonCrystalPositions,
  buttonSnowflakePositions,
} from "./frost-button-positions";

export const FrostOverlay = () => (
  <>
    <FrostFilter />

    <div
      className="absolute inset-0 pointer-events-none rounded-xl overflow-hidden"
      style={{ opacity: 0.35 }}
    >
      <div
        className="absolute inset-0"
        style={{
          filter: "url(#frost-noise)",
          background: "white",
        }}
      />
    </div>

    <div
      className="absolute inset-0 pointer-events-none rounded-xl"
      style={{
        background:
          `radial-gradient(ellipse at 30% 20%, rgba(255, 255, 255, 0.0875) 0%, transparent 50%), ` +
          `radial-gradient(ellipse at 70% 80%, rgba(200, 230, 255, 0.07) 0%, transparent 50%), ` +
          `linear-gradient(135deg, rgba(220, 240, 255, 0.0525) 0%, rgba(200, 230, 255, 0.035) 50%, rgba(220, 240, 255, 0.0525) 100%)`,
      }}
    />

    <div className="absolute inset-0 pointer-events-none rounded-xl overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            `linear-gradient(180deg, rgba(255, 255, 255, 0.07) 0%, transparent 40%), ` +
            `linear-gradient(0deg, rgba(255, 255, 255, 0.07) 0%, transparent 40%), ` +
            `linear-gradient(90deg, rgba(255, 255, 255, 0.0525) 0%, transparent 30%), ` +
            `linear-gradient(270deg, rgba(255, 255, 255, 0.0525) 0%, transparent 30%)`,
        }}
      />
    </div>

    <IceCracks />

    {buttonCrystalPositions.map((crystal) => (
      <ScatteredCrystal
        key={`${crystal.x}:${crystal.y}`}
        x={crystal.x}
        y={crystal.y}
        size={crystal.size * 0.35}
        rotation={crystal.rotation}
        delay={0}
      />
    ))}

    {buttonSnowflakePositions.map((snowflake) => (
      <Snowflake
        key={`${snowflake.x}:${snowflake.y}`}
        x={snowflake.x}
        y={snowflake.y}
        size={snowflake.size * 0.35}
        delay={0}
      />
    ))}

    <div
      className="absolute inset-0 rounded-xl pointer-events-none"
      style={{
        boxShadow: `inset 0 0 12px 3px rgba(200, 230, 255, 0.14), 0 0 15px 3px rgba(180, 220, 255, 0.105)`,
      }}
    />
  </>
);
