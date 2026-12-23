import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { useTranslation } from "react-i18next";

export const HeroRunsSkeleton = () => {
  const { t } = useTranslation();

  return (
    <div role="status" aria-label={t("common.loading")}>
      <CardListSkeleton rows={6} card={<ListTileSkeleton />} />
    </div>
  );
};
