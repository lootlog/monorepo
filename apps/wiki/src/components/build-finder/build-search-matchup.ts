import type {
  BuildSearchEntry,
  BuildSearchFighter,
} from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";

const fighterName = ({ profession, level }: BuildSearchFighter) =>
  [
    profession
      ? t(`filters.professions.${profession}`)
      : t("buildFinder.tile.noProfession"),
    level ?? "",
  ]
    .join(" ")
    .trim();

export const buildSearchMatchup = ({
  searched,
  rival,
}: Pick<BuildSearchEntry, "searched" | "rival">) => ({
  searched: fighterName(searched),
  rival: rival ? fighterName(rival) : t("buildFinder.tile.references"),
});
