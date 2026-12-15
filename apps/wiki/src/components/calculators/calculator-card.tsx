import type { ReactNode } from "react";
import { BookCheck, CircleHelp } from "lucide-react";
import { CardFooterDisclosure } from "@/components/common/card-footer-disclosure";
import { TextLink } from "@lootlog/ui/components/text-link";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import type { FormulaSource } from "@/lib/calculators";
import { Card } from "@lootlog/ui/components/card";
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
    <Card variant="flat" className="gap-0 py-0">
      <section aria-labelledby={`${id}-title`} className="flex flex-col">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border py-5">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2
              id={`${id}-title`}
              className="text-xl font-semibold tracking-tight text-foreground"
            >
              {title}
            </h2>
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
                  "mt-1 flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium",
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
          {actions}
        </header>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="flex min-w-0 flex-col gap-4 py-5 lg:pr-5">
            {children}
          </div>
          <div className="border-t border-border py-5 lg:border-t-0 lg:border-l lg:pl-5">
            {results}
          </div>
        </div>

        <CardFooterDisclosure
          title={t("calculators.howItWorks")}
          className="-mx-1 px-0"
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
      </section>
    </Card>
  );
}
