import { t } from "@/i18n/messages";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import { sectionTitle, wikiPageHead } from "@/lib/link-preview";

const SIDE_TITLE_KEYS = {
  mine: "fightPage.myTab",
  opponent: "fightPage.opponentTab",
} as const satisfies Record<FightSide, string>;

export const isFightSide = (value: string): value is FightSide =>
  Object.hasOwn(RIVAL_SIDE, value);

export const fightSideTitle = (side: FightSide) => t(SIDE_TITLE_KEYS[side]);

export const fightSideHead = (
  side: FightSide,
  section?: { readonly path: string; readonly titleKey: string },
) =>
  wikiPageHead({
    path: `/simulator/${side}${section?.path ?? ""}`,
    title: fightSideTitle(side),
    documentTitle: sectionTitle(
      ...(section ? [t(section.titleKey)] : []),
      fightSideTitle(side),
      t("fightPage.title"),
    ),
    description: t("fightPage.description"),
    noindex: true,
  });
