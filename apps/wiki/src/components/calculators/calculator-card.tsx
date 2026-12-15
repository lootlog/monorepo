import type { ReactNode } from "react";
import { BookCheck, CircleHelp } from "lucide-react";
import { CardFooterDisclosure } from "@/components/common/card-footer-disclosure";
import { TextLink } from "@lootlog/ui/components/text-link";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import type { FormulaSource } from "@/lib/calculators";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { Hint } from "@/components/common/hint";

type CalculatorCardProps = {
  id: string;
  title: string;
  description: string;
  source: FormulaSource;
  sourceUrl?: string;
  formula: string;
  actions?: ReactNode;
  results: ReactNode;
  children: ReactNode;
};

export function CalculatorCard({
  id,
  title,
  description,
  source,
  sourceUrl,
  formula,
  actions,
  results,
  children,
}: CalculatorCardProps) {
  const SourceIcon = source === "official" ? BookCheck : CircleHelp;

  return (
    <SectionCard variant="band" aria-labelledby={`${id}-title`}>
      <SectionCardHeader
        variant="band"
        id={`${id}-title`}
        title={title}
        actions={actions}
      />
      <div
        className={cn(
          "flex flex-col items-start gap-2 border-b border-border py-4",
          LIST_TILE_INSET_CLASS,
        )}
      >
        <p className="text-sm text-pretty text-muted-foreground">
          {description}
        </p>
        <Hint
          label={
            source === "community"
              ? t("calculators.communityDescription")
              : undefined
          }
        >
          <p
            className={cn(
              "flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium",
              source === "official"
                ? "bg-signal-ready/10 text-signal-ready"
                : "bg-signal-timer/10 text-signal-timer",
            )}
          >
            <SourceIcon aria-hidden="true" className="size-3.5 shrink-0" />
            {t(`calculators.${source}`)}
          </p>
        </Hint>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div
          className={cn(
            "flex min-w-0 flex-col gap-4 py-4",
            LIST_TILE_INSET_CLASS,
          )}
        >
          {children}
        </div>
        <div
          className={cn(
            "border-t border-border py-4 lg:border-t-0 lg:border-l",
            LIST_TILE_INSET_CLASS,
          )}
        >
          {results}
        </div>
      </div>

      <CardFooterDisclosure
        title={t("calculators.howItWorks")}
        className="px-2 sm:px-3"
      >
        <p className="text-pretty">{formula}</p>
        {source === "official" && sourceUrl ? (
          <TextLink
            className="text-sm"
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("calculators.sourceLink")}
          </TextLink>
        ) : (
          <p>{t("calculators.communityDescription")}</p>
        )}
      </CardFooterDisclosure>
    </SectionCard>
  );
}
