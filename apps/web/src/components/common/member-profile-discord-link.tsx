import {
  discordProfileWebUrl,
  openDiscordProfile,
} from "@/lib/discord-profile";
import { buttonVariants } from "@lootlog/ui/lib/button-variants";
import { ExternalLink } from "lucide-react";
import type { MouseEvent } from "react";
import { useTranslation } from "react-i18next";

const opensInNewContext = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export const MemberProfileDiscordLink = ({ userId }: { userId: string }) => {
  const { t } = useTranslation();

  return (
    <a
      href={discordProfileWebUrl(userId)}
      target="_blank"
      rel="noreferrer"
      onClick={(event) => {
        if (opensInNewContext(event)) return;
        event.preventDefault();
        openDiscordProfile(userId);
      }}
      className={buttonVariants({ size: "sm", className: "w-full" })}
    >
      <ExternalLink aria-hidden className="size-4" />
      {t("common.memberProfile.openInDiscord")}
    </a>
  );
};
