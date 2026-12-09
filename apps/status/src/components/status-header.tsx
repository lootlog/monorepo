import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LootlogMark } from "@lootlog/ui/components/lootlog-mark";
import {
  COMMUNITY_LINKS,
  PUBLIC_SITE_ORIGINS,
} from "@lootlog/domain/public-sites";

export function StatusHeader() {
  const { t } = useTranslation();

  return (
    <header className="border-b border-border bg-card/50">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-5 sm:px-8">
        <a
          href={PUBLIC_SITE_ORIGINS.web}
          className="inline-flex items-center gap-2.5 rounded-md text-lg font-bold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LootlogMark className="size-6 shrink-0" />
          <span>{t("status.header.brand")}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            {t("status.header.badge")}
          </span>
        </a>

        <nav className="flex items-center gap-4 text-sm font-medium text-muted-foreground">
          <a
            href={COMMUNITY_LINKS.discord}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("status.header.discord")}
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
          <a
            href={PUBLIC_SITE_ORIGINS.web}
            className="inline-flex items-center gap-1 rounded-md text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("status.header.openLootlog")}
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        </nav>
      </div>
    </header>
  );
}
