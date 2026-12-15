import { Link } from "@tanstack/react-router";
import { WikiSectionBadge } from "@/components/layout/wiki-section-badge";
import { t } from "@/i18n/messages";
import { WIKI_TOOL_SECTIONS } from "@/navigation/wiki-navigation";

export function HomeTools() {
  return (
    <ul className="grid gap-x-6 border-t border-border/40 sm:grid-cols-2 lg:grid-cols-3">
      {WIKI_TOOL_SECTIONS.map((section) => {
        const Icon = section.icon;

        return (
          <li key={section.link.to} className="border-b border-border/40">
            <Link
              {...section.link}
              className="group/tool flex h-full items-start gap-4 rounded-md px-2 py-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover/tool:bg-primary/12 group-hover/tool:text-primary group-focus-visible/tool:bg-primary/12 group-focus-visible/tool:text-primary">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className="flex items-center gap-2 text-[0.9375rem] font-semibold text-foreground">
                  {t(section.labelKey)}
                  <WikiSectionBadge section={section} />
                </span>
                {section.descriptionKey ? (
                  <span className="text-sm text-pretty text-muted-foreground">
                    {t(section.descriptionKey)}
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
