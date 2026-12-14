import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { FightSidePanel } from "@/components/fight/fight-side-panel";
import { t } from "@/i18n/messages";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import { wikiPageHead } from "@/lib/link-preview";

const SIDE_TITLES = {
  mine: "fightPage.myTab",
  opponent: "fightPage.opponentTab",
} as const satisfies Record<FightSide, string>;

const isFightSide = (value: string): value is FightSide =>
  Object.hasOwn(RIVAL_SIDE, value);

export const Route = createFileRoute("/simulator/_fight/$side")({
  component: FightSideRoute,
  params: {
    parse: ({ side }) => {
      if (!isFightSide(side)) throw notFound();

      return { side };
    },
    stringify: ({ side }) => ({ side }),
  },
  head: ({ params }) =>
    wikiPageHead({
      path: `/simulator/${params.side}`,
      title: t(SIDE_TITLES[params.side]),
      documentTitle: `${t(SIDE_TITLES[params.side])} – ${t("fightPage.title")}`,
      description: t("fightPage.description"),
      noindex: true,
    }),
});

function FightSideRoute() {
  const { side } = Route.useParams();

  return (
    <>
      <h1 className="sr-only">{t(SIDE_TITLES[side])}</h1>
      <FightSidePanel side={side}>
        <Outlet />
      </FightSidePanel>
    </>
  );
}
