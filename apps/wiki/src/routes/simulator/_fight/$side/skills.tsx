import { createFileRoute } from "@tanstack/react-router";
import { SetSkills } from "@/components/skills/set-skills";
import { fightSideHead } from "@/lib/fight/fight-side-page";

export const Route = createFileRoute("/simulator/_fight/$side/skills")({
  component: SetSkills,
  head: ({ params }) =>
    fightSideHead(params.side, {
      path: "/skills",
      titleKey: "setPage.skillsTab",
    }),
});
