import { createFileRoute } from "@tanstack/react-router";
import { RecordingImport } from "@/components/recordings/recording-import";

export const Route = createFileRoute("/moderation/recordings")({
  component: RecordingImport,
});
