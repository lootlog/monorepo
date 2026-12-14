import { X } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lootlog/ui/components/accordion";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { formatShare } from "@/components/fight/fight-stat-rows";
import type { BuildSearchEntry } from "@/contexts/build-search-context";
import { t } from "@/i18n/messages";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BuildFinderResult } from "./build-finder-result";

type DoneEntry = Extract<BuildSearchEntry, { status: "done" }>;

type BuildSearchHistoryProps = {
  entries: readonly BuildSearchEntry[];
  inputs: string;
  tree: readonly SkillDefinition[];
  onApply: (entry: DoneEntry) => void;
  onUndo: (entry: DoneEntry) => void;
  onSimulate: (entry: DoneEntry, matchup: BuildMatchup) => void;
  onDismiss: (id: number) => void;
};

const TITLE_ID = "build-search-history";

const startTime = (startedAt: number) =>
  new Date(startedAt).toLocaleTimeString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
  });

export function BuildSearchHistory({
  entries,
  inputs,
  tree,
  onApply,
  onUndo,
  onSimulate,
  onDismiss,
}: BuildSearchHistoryProps) {
  const finished = entries.filter((entry) => entry.status !== "running");

  if (finished.length === 0) return null;

  const [latest] = finished;

  return (
    <SectionCard aria-labelledby={TITLE_ID}>
      <SectionCardHeader
        id={TITLE_ID}
        title={t("buildFinder.history.title")}
        description={t("buildFinder.history.note")}
      />
      <SectionCardContent>
        <Accordion multiple defaultValue={latest ? [latest.id] : []}>
          {finished.map((entry) => (
            <AccordionItem
              key={entry.id}
              value={entry.id}
              className="border-b border-border/60 py-3 last:border-b-0"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <AccordionTrigger>
                    {t("buildFinder.history.startedAt", {
                      time: startTime(entry.startedAt),
                    })}
                    {entry.status === "done"
                      ? ` · ${formatShare(entry.run.proposal.current.winRate)} → ${formatShare(
                          entry.run.proposal.improves
                            ? entry.run.proposal.proposed.winRate
                            : entry.run.proposal.current.winRate,
                        )}`
                      : null}
                  </AccordionTrigger>
                  <p className="mt-1 text-xs text-pretty text-muted-foreground">
                    {entry.summary}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t("buildFinder.history.dismiss")}
                  onClick={() => onDismiss(entry.id)}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
              <AccordionContent className="flex flex-col gap-3">
                {entry.status === "failed" ? (
                  <p className="text-sm">{t("buildFinder.history.failed")}</p>
                ) : null}
                {entry.status === "done" ? (
                  <>
                    {entry.inputs === inputs || entry.isApplied ? null : (
                      <p className="text-xs text-muted-foreground">
                        {t("buildFinder.history.stale")}
                      </p>
                    )}
                    <BuildFinderResult
                      run={entry.run}
                      tree={tree}
                      side={entry.side}
                      isApplied={entry.isApplied}
                      onApply={() => onApply(entry)}
                      onUndo={() => onUndo(entry)}
                      onSimulate={(matchup) => onSimulate(entry, matchup)}
                    />
                  </>
                ) : null}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </SectionCardContent>
    </SectionCard>
  );
}
