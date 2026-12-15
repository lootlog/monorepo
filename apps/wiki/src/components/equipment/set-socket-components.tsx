import { groupBy, sortBy, sumBy } from "es-toolkit";
import {
  findSymbol,
  fusionGoldCost,
  hasSocket,
  socketOptions,
} from "@lootlog/domain/item-socket";
import { formatNumber } from "@lootlog/domain/locale";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { SocketItem } from "@/components/sockets/socket-item";
import { useSocketItems } from "@/hooks/use-socket-items";
import { useWornItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import { formatGold } from "@/lib/upgrade-cost-format";
import { EmptyNotice } from "@/components/common/empty-notice";
import { SetItemRow } from "./set-item-row";

const findChosenSymbol = (
  options: ReadonlyArray<{ bonus: string; symbolId: number }>,
  bonus: string | undefined,
) => {
  const symbolId = options.find((option) => option.bonus === bonus)?.symbolId;

  return symbolId === undefined ? undefined : findSymbol(symbolId);
};

export function SetSocketComponents() {
  const wornItems = useWornItems();
  const itemsById = useSocketItems();
  const symbolItems = [...itemsById.values()];

  const rows = [...wornItems].flatMap(([slotId, { item, dropped, upgrade }]) =>
    hasSocket(dropped)
      ? [
          {
            slotId,
            item,
            upgrade,
            symbol: findChosenSymbol(
              socketOptions(dropped, symbolItems),
              upgrade.symbol,
            ),
          },
        ]
      : [],
  );

  const symbols = rows.flatMap(({ symbol }) => (symbol ? [symbol] : []));

  const components = sortBy(
    Object.entries(
      groupBy(
        symbols.flatMap(({ recipe }) => recipe),
        ({ id }) => id,
      ),
    ).map(([id, needed]) => ({
      id: Number(id),
      count: sumBy(needed, ({ count }) => count),
    })),
    [({ id }) => id],
  );

  return (
    <SectionCard variant="band" aria-labelledby="set-page-socket-components">
      <SectionCardHeader
        variant="band"
        id="set-page-socket-components"
        title={t("socket.set.title")}
        description={t("socket.set.description")}
      />
      <SectionCardContent variant="band" className="flex flex-col gap-4">
        {rows.length === 0 ? (
          <EmptyNotice>{t("socket.set.noSockets")}</EmptyNotice>
        ) : (
          <>
            {symbols.length === 0 ? (
              <EmptyNotice>{t("socket.set.none")}</EmptyNotice>
            ) : (
              <>
                <StatsTileGrid
                  framed
                  aria-live="polite"
                  className="sm:grid-cols-3"
                >
                  <StatsTile
                    label={t("socket.set.fusions")}
                    value={formatNumber(symbols.length)}
                  />
                  <StatsTile
                    label={t("socket.set.components")}
                    value={formatNumber(
                      sumBy(components, ({ count }) => count),
                    )}
                  />
                  <StatsTile
                    label={t("socket.set.gold")}
                    value={formatGold(
                      sumBy(symbols, ({ tier }) => fusionGoldCost(tier)),
                    )}
                  />
                </StatsTileGrid>
                <section
                  aria-labelledby="set-socket-components-list"
                  className="flex flex-col gap-3"
                >
                  <h3
                    id="set-socket-components-list"
                    className="text-base font-semibold text-foreground"
                  >
                    {t("socket.set.componentsList")}
                  </h3>
                  <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                    {components.map(({ id, count }) => (
                      <li key={id}>
                        <SocketItem
                          item={itemsById.get(id)}
                          detail={t("socket.count", { count })}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
            <section
              aria-labelledby="set-socket-items-list"
              className="flex flex-col gap-1"
            >
              <h3
                id="set-socket-items-list"
                className="text-base font-semibold text-foreground"
              >
                {t("socket.set.items")}
              </h3>
              <ul className="divide-y divide-border/60">
                {rows.map(({ slotId, item, upgrade, symbol }) => (
                  <SetItemRow
                    key={slotId}
                    item={item}
                    upgrade={upgrade}
                    detail={t(`slots.${slotId}`)}
                  >
                    {symbol ? (
                      <SocketItem
                        item={itemsById.get(symbol.tier.symbols[symbol.bonus])}
                      />
                    ) : (
                      <span className="rounded-md border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground">
                        {t("socket.set.emptySocket")}
                      </span>
                    )}
                  </SetItemRow>
                ))}
              </ul>
            </section>
          </>
        )}
      </SectionCardContent>
    </SectionCard>
  );
}
