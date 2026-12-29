import { useGetUserWrapped } from "@lootlog/client/main";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useUserFeature } from "@/hooks/api/user/use-user-feature";
import { useSession } from "@/hooks/auth/use-session";
import { useWrappedShare } from "./use-wrapped-share";
import { WrappedGameTitleToggle } from "./wrapped-game-title-toggle";
import { WrappedShareControls } from "./wrapped-share-controls";
import { WrappedCardStylePicker } from "./wrapped-card-style-picker";
import { buildWrappedScreens } from "./wrapped-screens";
import { WrappedStatus } from "./wrapped-status";
import { WrappedStory } from "./wrapped-story";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import { wrappedTitleDefaultStyle } from "@lootlog/domain/wrapped";
import { WRAPPED_STALE_MS, WRAPPED_YEAR } from "./wrapped-year";

export const WrappedPage = () => {
  const { t } = useTranslation();
  const session = useSession();
  const [pickedStyle, setPickedStyle] = useState<WrappedStyle | null>(null);
  const { share, unshare, showTitle } = useWrappedShare(WRAPPED_YEAR);
  const canShowTitleInGame = useUserFeature("wrappedTitles") === true;

  const isAvailable = useUserFeature("wrapped");

  const query = useGetUserWrapped(
    { year: WRAPPED_YEAR },
    { query: { staleTime: WRAPPED_STALE_MS, enabled: isAvailable === true } },
  );

  const dashboardLink = (
    <Link to="/@me" className="btn alt">
      {t("wrapped.status.backToDashboard")}
    </Link>
  );

  if (isAvailable === false) {
    return (
      <WrappedStatus
        title={t("wrapped.status.unavailable")}
        hint={t("wrapped.status.unavailableHint")}
      >
        {dashboardLink}
      </WrappedStatus>
    );
  }

  if (query.data === undefined) {
    return query.isError ? (
      <WrappedStatus
        title={t("wrapped.status.error")}
        hint={t("wrapped.status.errorHint")}
      >
        <button
          type="button"
          className="btn"
          onClick={() => void query.refetch()}
        >
          {t("wrapped.status.retry")}
        </button>
        {dashboardLink}
      </WrappedStatus>
    ) : (
      <WrappedStatus title={t("wrapped.status.loading")} isBusy>
        {dashboardLink}
      </WrappedStatus>
    );
  }

  const wrapped = query.data;

  const [firstScreen, ...otherScreens] = buildWrappedScreens(wrapped, t, {
    isOwner: true,
    fallbackName: session.data?.user.name ?? null,
  });

  if (firstScreen === undefined) {
    return (
      <WrappedStatus
        title={t("wrapped.status.empty")}
        hint={t("wrapped.status.emptyHint")}
      >
        {dashboardLink}
      </WrappedStatus>
    );
  }

  const style =
    pickedStyle ?? wrapped.style ?? wrappedTitleDefaultStyle(wrapped.title);

  const pickStyle = (next: WrappedStyle) => {
    setPickedStyle(next);

    if (wrapped.shareToken !== null) share.mutate(next);
  };

  return (
    <WrappedStory
      screens={[firstScreen, ...otherScreens]}
      year={wrapped.year}
      close={
        <Link
          to="/@me"
          className="pill"
          aria-label={t("wrapped.controls.close")}
        >
          <span aria-hidden="true">✕</span>
        </Link>
      }
      finale={
        <div className="controls">
          <WrappedCardStylePicker selected={style} onSelect={pickStyle} />
          <WrappedShareControls
            shareToken={wrapped.shareToken}
            isBusy={share.isPending || unshare.isPending}
            onShare={() => share.mutate(style)}
            onUnshare={() => unshare.mutate()}
          />
          {canShowTitleInGame && (
            <WrappedGameTitleToggle
              isShown={wrapped.titleShownInGame}
              isBusy={showTitle.isPending}
              onChange={(shown) => showTitle.mutate(shown)}
            />
          )}
        </div>
      }
    />
  );
};
