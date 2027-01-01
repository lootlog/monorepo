import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/guard",
)({
  beforeLoad: ({ params, location }) => {
    throw redirect({
      to: "/$guildId/events/$eventId/respawn-watch",
      params,
      search: true,
      hash: location.hash,
      replace: true,
    });
  },
});
