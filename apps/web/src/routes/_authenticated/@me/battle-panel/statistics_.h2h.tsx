import { createFileRoute, redirect } from "@tanstack/react-router";
import { battlePanelHeadToHeadSearchParams } from "@/features/user/battle-panel/battle-panel-search";

export const Route = createFileRoute(
  "/_authenticated/@me/battle-panel/statistics_/h2h",
)({
  validateSearch: battlePanelHeadToHeadSearchParams.decode,
  beforeLoad: ({ location }) => {
    throw redirect({
      to: "/@me/battle-panel/opponents",
      search: battlePanelHeadToHeadSearchParams.decode(location.search),
    });
  },
});
