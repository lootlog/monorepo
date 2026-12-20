import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { DiscordIcon } from "@lootlog/ui/components/discord-icon";
import { COMMUNITY_LINKS } from "@lootlog/domain/public-sites";

export function StatusDiscordButton({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      className={className}
      render={
        <a
          href={COMMUNITY_LINKS.discord}
          target="_blank"
          rel="noopener noreferrer"
        >
          <DiscordIcon className="size-4" />
          {t("status.discordUpdates")}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </a>
      }
    />
  );
}
