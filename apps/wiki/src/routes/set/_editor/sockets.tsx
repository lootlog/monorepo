import { createFileRoute } from "@tanstack/react-router";
import { SetSocketComponents } from "@/components/equipment/set-socket-components";
import { setSectionHead } from "@/lib/set-section-page";

export const Route = createFileRoute("/set/_editor/sockets")({
  component: SetSocketComponents,
  head: () => setSectionHead("/set/sockets", "setPage.socketsTab"),
});
