import { getApiErrorStatus } from "@lootlog/client/transport";
import { RouteErrorState } from "@/components/router/route-error-state";
import { RouteRetryButton } from "@/components/router/route-retry-button";
import {
  getRouteErrorKind,
  type RouteErrorKind,
} from "@/lib/router/route-errors";
import { Button } from "@lootlog/ui/components/button";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

type EventLoadErrorBack =
  | { backTo: "none" }
  | { backTo: "list" }
  | { backTo: "event"; eventId: string }
  | { backTo: "hero"; eventId: string; heroId: string };

type EventLoadErrorProps = EventLoadErrorBack & {
  guildId: string;
  error?: unknown;
  status?: 404;
  titles?: Partial<Record<Exclude<RouteErrorKind, 401>, string>>;
  onRetry?: () => Promise<object>;
};

const TITLE_KEYS = {
  403: "events.accessDenied",
  404: "events.loadError.notFound",
  failed: "events.loadError.title",
} as const;

export const EventLoadError = (props: EventLoadErrorProps) => {
  const { t } = useTranslation();
  const { guildId, error, titles, onRetry } = props;

  const status = props.status ?? getApiErrorStatus(error);
  const kind = getRouteErrorKind(status);

  const backLink = (() => {
    switch (props.backTo) {
      case "hero":
        return (
          <Link
            to="/$guildId/events/$eventId/heroes/$heroId"
            params={{ guildId, eventId: props.eventId, heroId: props.heroId }}
          >
            {t("events.common.backToHero")}
          </Link>
        );
      case "event":
        return (
          <Link
            to="/$guildId/events/$eventId"
            params={{ guildId, eventId: props.eventId }}
          >
            {t("events.common.backToEvent")}
          </Link>
        );
      case "list":
        return (
          <Link to="/$guildId/events" params={{ guildId }}>
            {t("events.backToList")}
          </Link>
        );
      case "none":
        return null;
    }
  })();

  return (
    <RouteErrorState
      status={status}
      title={kind === 401 ? undefined : (titles?.[kind] ?? t(TITLE_KEYS[kind]))}
      primaryAction={
        onRetry && kind === "failed" ? (
          <RouteRetryButton
            onRetry={async () => {
              await onRetry();
            }}
          />
        ) : undefined
      }
      secondaryAction={
        backLink ? (
          <Button variant="outline" render={backLink} nativeButton={false} />
        ) : undefined
      }
    />
  );
};
