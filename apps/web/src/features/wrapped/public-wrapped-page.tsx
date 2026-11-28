import { usePublicWrappedControllerGetSharedWrapped } from "@lootlog/client/main";
import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { getRouteErrorStatus } from "@/lib/router/route-errors";
import { buildWrappedSlides } from "./wrapped-slides";
import { WrappedStatus } from "./wrapped-status";
import { WrappedStory } from "./wrapped-story";
import { wrappedTitleStyle } from "./wrapped-title";
import { WRAPPED_STALE_MS } from "./wrapped-year";

export const PublicWrappedPage = () => {
  const { t } = useTranslation();
  const { token } = useParams({ from: "/wrapped/$token" });

  const query = usePublicWrappedControllerGetSharedWrapped(
    { token },
    { query: { staleTime: WRAPPED_STALE_MS } },
  );

  const landingLink = (
    <a href="/" className="btn">
      {t("wrapped.status.backToLanding")}
    </a>
  );

  if (query.isPending) {
    return <WrappedStatus title={t("wrapped.status.loadingPublic")} isBusy />;
  }

  const [firstSlide, ...otherSlides] = query.data
    ? buildWrappedSlides(query.data, t, { isOwner: false, fallbackName: null })
    : [];

  if (query.data === undefined || firstSlide === undefined) {
    const isMissing =
      query.data !== undefined || getRouteErrorStatus(query.error) === 404;

    return (
      <WrappedStatus
        title={t(
          isMissing ? "wrapped.status.notFound" : "wrapped.status.error",
        )}
        hint={t(
          isMissing
            ? "wrapped.status.notFoundHint"
            : "wrapped.status.errorHint",
        )}
      >
        {!isMissing && (
          <button
            type="button"
            className="btn alt"
            onClick={() => void query.refetch()}
          >
            {t("wrapped.status.retry")}
          </button>
        )}
        {landingLink}
      </WrappedStatus>
    );
  }

  return (
    <WrappedStory
      slides={[firstSlide, ...otherSlides]}
      style={query.data.style ?? wrappedTitleStyle(query.data)}
      year={query.data.year}
      close={
        <a href="/" className="pill" aria-label={t("wrapped.controls.close")}>
          <span aria-hidden="true">✕</span>
        </a>
      }
      finale={null}
    />
  );
};
