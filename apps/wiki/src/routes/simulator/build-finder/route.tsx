import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FightNav } from "@/components/fight/fight-nav";
import { TabbedPage } from "@/components/layout/tabbed-page";

export const Route = createFileRoute("/simulator/build-finder")({
  component: BuildFinderLayout,
});

function BuildFinderLayout() {
  return (
    <TabbedPage tabs={<FightNav />}>
      <Outlet />
    </TabbedPage>
  );
}
