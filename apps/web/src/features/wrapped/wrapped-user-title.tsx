import { useLootsControllerGetUserWrappedTitle } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { useUserFeature } from "@/hooks/api/user/use-user-feature";
import { WRAPPED_STALE_MS, WRAPPED_YEAR } from "./wrapped-year";

export const WrappedUserTitle = () => {
  const { t } = useTranslation();
  const hasWrapped = useUserFeature("wrapped") === true;

  const title = useLootsControllerGetUserWrappedTitle(
    { year: WRAPPED_YEAR },
    { query: { staleTime: WRAPPED_STALE_MS, enabled: hasWrapped } },
  ).data?.title;

  if (!title) return null;

  return (
    <span className="truncate text-xs leading-none text-sidebar-foreground/60">
      {t(`wrappedTitles.${title}`)}
    </span>
  );
};
