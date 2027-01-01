import { useTranslation } from "react-i18next";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { useGuildPresence } from "@/hooks/use-guild-presence";

export const GuildPresenceStatus = ({
  guildId,
}: {
  guildId: string | undefined;
}) => {
  const { t } = useTranslation();
  const { status, refetch } = useGuildPresence(guildId);

  if (!guildId || status === "ready" || status === "loading") return null;

  return (
    <QueryErrorNotice
      message={t(`common.presence.${status}`)}
      onRetry={refetch}
    />
  );
};
