import type { CatalogNpcDtoOutput } from "@lootlog/client/catalog";
import type { ReactNode } from "react";
import { t } from "@/i18n/messages";
import { formatCatalogDay } from "@/lib/catalog-days";
import { npcProfession } from "@/lib/npc-summary";

type Fact = { label: string; value: ReactNode };

export function NpcFacts({ npc }: { npc: CatalogNpcDtoOutput }) {
  const profession = npcProfession(npc.prof);

  const facts: Fact[] = [
    ...(profession ? [{ label: t("npc.profession"), value: profession }] : []),
    ...(npc.lvl > 0
      ? []
      : [{ label: t("item.level"), value: t("npc.elasticLevel") }]),
    ...(npc.firstSeenOn
      ? [
          {
            label: t("npc.firstSeenOn"),
            value: formatCatalogDay(npc.firstSeenOn),
          },
        ]
      : []),
  ];

  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3 border-y border-border/60 py-3">
      {facts.map(({ label, value }) => (
        <div key={label} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-sm font-semibold text-foreground tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
