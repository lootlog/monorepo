import { createFileRoute, Outlet } from "@tanstack/react-router";
import { BuildFinderNav } from "@/components/build-finder/build-finder-nav";
import { TabbedPage } from "@/components/layout/tabbed-page";

export const Route = createFileRoute("/simulator/build-finder")({
  component: BuildFinderLayout,
});

function BuildFinderLayout() {
  return (
    <TabbedPage tabs={<BuildFinderNav />}>
      <Outlet />
    </TabbedPage>
  );
}
