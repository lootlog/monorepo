import { createFileRoute } from "@tanstack/react-router";
import { SetSkills } from "@/components/skills/set-skills";

export const Route = createFileRoute("/simulator/_fight/$side/skills")({
  component: SetSkills,
});
