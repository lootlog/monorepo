import { createFileRoute, redirect } from "@tanstack/react-router";
import { battlePanelAbyssSearchParams } from "@/features/user/battle-panel/battle-panel-search";

export const Route = createFileRoute(
  "/_authenticated/@me/battle-panel/abyss_/h2h",
)({
  validateSearch: battlePanelAbyssSearchParams.decode,
  beforeLoad: ({ location }) => {
    throw redirect({
      to: "/@me/battle-panel/abyss",
      search: battlePanelAbyssSearchParams.decode(location.search),
    });
  },
});
