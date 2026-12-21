import type { FC } from "react";
import { getFixedT } from "@/i18n/translation";
import { EmptyState } from "@/components/empty-state";
import { openLootlogApp } from "@/lib/open-lootlog-app";

const t = getFixedT("common");

export const NoLootlogEmptyState: FC = () => {
  return (
    <EmptyState
      action={{ label: t("noLootlog.action"), onClick: () => openLootlogApp() }}
      description={t("noLootlog.description")}
      title={t("noLootlog.title")}
    />
  );
};
