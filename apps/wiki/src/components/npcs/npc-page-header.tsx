import type { CatalogNpcDto } from "@lootlog/client/catalog";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { NpcPortrait } from "@/components/common/npc-portrait";
import { NpcFactLinks } from "@/components/npcs/npc-fact-links";
import { NpcFacts } from "@/components/npcs/npc-facts";
import { NpcFormerLevels } from "@/components/npcs/npc-former-levels";
import { NpcKindLevel } from "@/components/npcs/npc-kind-level";
import { ReportButton } from "@/components/reports/report-button";
import { t } from "@/i18n/messages";

export function NpcPageHeader({ npc }: { npc: CatalogNpcDto | undefined }) {
  if (!npc) {
    return (
      <>
        <div className="flex min-w-0 items-center gap-4">
          <Skeleton className="size-24 shrink-0 rounded-lg" />
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-72 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-16 w-full" />
      </>
    );
  }

  return (
    <>
      <PortalPageHeader
        media={<NpcPortrait key={npc.icon} icon={npc.icon} size="md" />}
        eyebrow={
          <p className="text-muted-foreground">
            <NpcKindLevel npc={npc} />
          </p>
        }
        title={npc.name}
      />
      <div
        role="group"
        aria-label={t("npc.actions")}
        className="flex flex-wrap gap-2"
      >
        <ReportButton subjectType="NPC" subjectId={npc.id} name={npc.name} />
      </div>
      <NpcFacts npc={npc} />
      <NpcFormerLevels formerLevels={npc.formerLevels} />
      <NpcFactLinks npc={npc} />
    </>
  );
}
