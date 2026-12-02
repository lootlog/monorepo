import type { WornItem } from "@lootlog/domain/worn-equipment";
import type { Item } from "@lootlog/margonem/game-events";
import { Option, Schema } from "effect";

const HERO_ITEM_LOCATION = "g";

const FIRST_WORN_SLOT = 1;

const LAST_WORN_SLOT = 10;

const RuntimeHeroItem = Schema.Struct({
  tpl: Schema.Int.check(Schema.isGreaterThan(0)),
  cl: Schema.Int,
  st: Schema.Int,
  own: Schema.Union([Schema.Int, Schema.String]),
  loc: Schema.String,
  stat: Schema.String,
});

type RuntimeHeroItem = typeof RuntimeHeroItem.Type;

const decodeHeroItems = Schema.decodeUnknownOption(
  Schema.Array(Schema.Unknown),
);

const decodeHeroItem = Schema.decodeUnknownOption(RuntimeHeroItem);

type HeroEquipmentRuntimeWindow = Window & {
  Engine?: {
    hero?: { d?: { id?: number } };
    items?: { fetchLocationItems?: (location: string) => readonly Item[] };
  };
  g?: { item?: Record<string, Item> };
  hero?: { id?: number | string };
};

const getRuntimeWindow = (): HeroEquipmentRuntimeWindow => window;

const readHeroItems = () => {
  const runtimeWindow = getRuntimeWindow();
  const engine = runtimeWindow.Engine;

  const items = engine
    ? engine.items?.fetchLocationItems?.(HERO_ITEM_LOCATION)
    : Object.values(runtimeWindow.g?.item ?? {});

  return Option.getOrElse(decodeHeroItems(items), () => []);
};

const readHeroId = () => {
  const runtimeWindow = getRuntimeWindow();

  return String(
    runtimeWindow.Engine
      ? runtimeWindow.Engine.hero?.d?.id
      : runtimeWindow.hero?.id,
  );
};

const isWornBy = (item: RuntimeHeroItem, heroId: string) =>
  item.loc === HERO_ITEM_LOCATION &&
  String(item.own) === heroId &&
  item.st >= FIRST_WORN_SLOT &&
  item.st <= LAST_WORN_SLOT;

export function getHeroWornItems(): readonly WornItem[] {
  const heroId = readHeroId();

  return readHeroItems().flatMap((candidate) =>
    Option.match(decodeHeroItem(candidate), {
      onNone: () => [],
      onSome: (item) =>
        isWornBy(item, heroId)
          ? [{ tpl: item.tpl, cl: item.cl, stat: item.stat }]
          : [],
    }),
  );
}
