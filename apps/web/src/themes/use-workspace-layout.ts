import { useMatches } from "@tanstack/react-router";

const FULLSCREEN_ROUTE_IDS: ReadonlySet<string> = new Set([
  "/_authenticated/@me/wrapped",
  "/_authenticated/$guildId/wrapped",
]);

export const useWorkspaceLayout = () =>
  useMatches({
    select: (matches) => {
      if (matches.some((match) => FULLSCREEN_ROUTE_IDS.has(match.routeId)))
        return "fullscreen";

      if (
        matches.some(
          (match) =>
            match.routeId === "/_authenticated/@me/settings/appearance",
        )
      )
        return "gallery";

      return matches.some((match) => match.routeId === "/_authenticated")
        ? "workspace"
        : "public";
    },
  });
