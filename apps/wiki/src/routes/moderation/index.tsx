import { createFileRoute } from "@tanstack/react-router";
import { ModerationQueue } from "@/components/reports/moderation-queue";

export const Route = createFileRoute("/moderation/")({
  component: ModerationQueue,
});
