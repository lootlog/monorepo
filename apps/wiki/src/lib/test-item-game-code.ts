import {
  type CreatedItem,
  createdItemValue,
} from "@lootlog/domain/item-creation";
import { getItemClByType } from "@lootlog/domain/item-type";
import { toCatalogItem } from "@/lib/test-items";

const BAG_COLUMNS = 7;

const HERO_ID_EXPRESSION = "NI ? Engine.hero.d.id : hero.id";

const HERO_ID_PLACEHOLDER = "__HERO_ID__";

export const testItemGameCode = (
  draft: { name: string; icon: string; item: CreatedItem },
  slot: number,
) => {
  const { name, icon, stat } = toCatalogItem({ ...draft, id: slot });

  const gameItem = JSON.stringify({
    id: slot,
    hid: slot,
    tpl: slot,
    name,
    own: HERO_ID_PLACEHOLDER,
    loc: "g",
    icon,
    x: slot % BAG_COLUMNS,
    y: Math.floor(slot / BAG_COLUMNS),
    cl: getItemClByType(draft.item.type),
    pr: createdItemValue(draft.item),
    prc: "zl",
    st: 0,
    stat,
  }).replace(`"${HERO_ID_PLACEHOLDER}"`, HERO_ID_EXPRESSION);

  return `!function(){
  const NI = typeof window.Engine != "undefined";
  const parse = NI ? Engine.communication.parseJSON : parseInput;
  parse({ item: { "${slot}": { del: 1 } } });
  parse({ item: { "${slot}": ${gameItem} } });
}();`;
};
