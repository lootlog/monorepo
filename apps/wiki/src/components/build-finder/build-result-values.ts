import { formatShare } from "@/components/fight/fight-stat-rows";

export const buildResultValues =
  (generated: boolean, showsProposal: boolean) =>
  (current: number, proposed: number) => ({
    before: formatShare(generated ? proposed : current),
    after: showsProposal && !generated ? formatShare(proposed) : null,
    isBetter: proposed > current,
  });
