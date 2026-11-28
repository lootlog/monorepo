import { useLootsControllerGetGuildWrapped } from "@lootlog/client/main";
import { WRAPPED_STYLES, type WrappedStyle } from "@lootlog/schema/wrapped";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useLocalStorage } from "usehooks-ts";
import { getRouteErrorStatus } from "@/lib/router/route-errors";
import { useUserFeature } from "@/hooks/api/user/use-user-feature";
import { buildGuildWrappedSlides } from "./guild-wrapped-slides";
import { WrappedStatus } from "./wrapped-status";
import { WrappedStory } from "./wrapped-story";
import { WRAPPED_YEAR } from "./wrapped-year";

const WRAPPED_STALE_MS = 5 * 60_000;

const STYLE_STORAGE_KEY = "guild-wrapped-style";

const DEFAULT_STYLE: WrappedStyle = "glass";

const guildRouteApi = getRouteApi("/_authenticated/$guildId");

const STATUS_KEYS = {
  403: {
    title: "wrapped.guild.status.forbidden",
    hint: "wrapped.guild.status.forbiddenHint",
  },
  404: {
    title: "wrapped.guild.status.notFound",
    hint: "wrapped.guild.status.notFoundHint",
  },
} as const;

export const GuildWrappedPage = () => {
  const { t } = useTranslation();
  const { guildId } = guildRouteApi.useParams();
  const organization = guildRouteApi.useLoaderData();

  const [storedStyle, setStoredStyle] = useLocalStorage<string>(
    STYLE_STORAGE_KEY,
    DEFAULT_STYLE,
  );

  const style =
    WRAPPED_STYLES.find((known) => known === storedStyle) ?? DEFAULT_STYLE;

  const isAvailable = useUserFeature("wrapped");

  const query = useLootsControllerGetGuildWrapped(
    { guildId, year: WRAPPED_YEAR },
    { query: { staleTime: WRAPPED_STALE_MS, enabled: isAvailable === true } },
  );

  const statsLink = (
    <Link to="/$guildId/stats/loots" params={{ guildId }} className="btn alt">
      {t("wrapped.guild.status.backToStats")}
    </Link>
  );

  if (isAvailable === false) {
    return (
      <WrappedStatus
        title={t("wrapped.status.unavailable")}
        hint={t("wrapped.status.unavailableHint")}
      >
        {statsLink}
      </WrappedStatus>
    );
  }

  if (query.data === undefined) {
    if (!query.isError) {
      return (
        <WrappedStatus title={t("wrapped.guild.status.loading")} isBusy>
          {statsLink}
        </WrappedStatus>
      );
    }

    const status = getRouteErrorStatus(query.error);

    const denied =
      status === 403 || status === 404 ? STATUS_KEYS[status] : null;

    return (
      <WrappedStatus
        title={t(denied?.title ?? "wrapped.status.error")}
        hint={t(denied?.hint ?? "wrapped.status.errorHint")}
      >
        {!denied && (
          <button
            type="button"
            className="btn"
            onClick={() => void query.refetch()}
          >
            {t("wrapped.status.retry")}
          </button>
        )}
        {statsLink}
      </WrappedStatus>
    );
  }

  const [firstSlide, ...otherSlides] = buildGuildWrappedSlides(
    query.data,
    organization?.guild.name ?? t("wrapped.guild.fallbackName"),
    t,
  );

  if (firstSlide === undefined) {
    return (
      <WrappedStatus
        title={t("wrapped.status.empty")}
        hint={t("wrapped.guild.status.emptyHint")}
      >
        {statsLink}
      </WrappedStatus>
    );
  }

  return (
    <WrappedStory
      slides={[firstSlide, ...otherSlides]}
      style={style}
      year={query.data.year}
      close={
        <Link
          to="/$guildId/stats/loots"
          params={{ guildId }}
          className="pill"
          aria-label={t("wrapped.controls.close")}
        >
          <span aria-hidden="true">✕</span>
        </Link>
      }
      finale={null}
      onStyleChange={setStoredStyle}
    />
  );
};
