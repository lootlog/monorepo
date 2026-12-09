import { useTranslation } from "react-i18next";
import {
  COMMUNITY_LINKS,
  PUBLIC_SITE_ORIGINS,
  docsPageUrl,
} from "@lootlog/domain/public-sites";

const copyrightYear = new Date().getFullYear();

export function StatusFooter() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-border py-8 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-4xl flex-col gap-4 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span>{t("status.footer.copyright", { year: copyrightYear })}</span>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a
            href={PUBLIC_SITE_ORIGINS.web}
            className="rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("status.footer.home")}
          </a>
          <a
            href={docsPageUrl("index")}
            className="rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("status.footer.docs")}
          </a>
          <a
            href={COMMUNITY_LINKS.discord}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("status.footer.discord")}
          </a>
          <a
            href={COMMUNITY_LINKS.github}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("status.footer.github")}
          </a>
        </nav>
      </div>
    </footer>
  );
}
