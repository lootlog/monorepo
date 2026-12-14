import { createFileRoute } from "@tanstack/react-router";
import { SetSkills } from "@/components/skills/set-skills";
import { setSectionHead } from "@/lib/set-section-page";

export const Route = createFileRoute("/set/_editor/skills")({
  component: SetSkills,
  head: () => setSectionHead("/set/skills", "setPage.skillsTab"),
});
