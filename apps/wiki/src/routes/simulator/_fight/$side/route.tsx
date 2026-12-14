import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { FightSidePanel } from "@/components/fight/fight-side-panel";
import {
  fightSideHead,
  fightSideTitle,
  isFightSide,
} from "@/lib/fight/fight-side-page";

export const Route = createFileRoute("/simulator/_fight/$side")({
  component: FightSideRoute,
  params: {
    parse: ({ side }) => {
      if (!isFightSide(side)) throw notFound();

      return { side };
    },
    stringify: ({ side }) => ({ side }),
  },
  head: ({ params }) => fightSideHead(params.side),
});

function FightSideRoute() {
  const { side } = Route.useParams();

  return (
    <>
      <h1 className="sr-only">{fightSideTitle(side)}</h1>
      <FightSidePanel side={side}>
        <Outlet />
      </FightSidePanel>
    </>
  );
}
