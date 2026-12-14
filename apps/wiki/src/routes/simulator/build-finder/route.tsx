import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FightToolbar } from "@/components/fight/fight-toolbar";

export const Route = createFileRoute("/simulator/build-finder")({
  component: BuildFinderLayout,
});

function BuildFinderLayout() {
  return (
    <div className="flex flex-col pb-10">
      <FightToolbar />
      <Outlet />
    </div>
  );
}
