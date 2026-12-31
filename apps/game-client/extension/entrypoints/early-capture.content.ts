import { defineContentScript } from "wxt/utils/define-content-script";
import { gameMatches, excludedGameMatches } from "../matches";
import { startEarlyCapture } from "@/lib/margonem-runtime/early-capture";

export default defineContentScript({
  matches: gameMatches,
  excludeMatches: excludedGameMatches,
  world: "MAIN",
  runAt: "document_start",
  main: () => startEarlyCapture("extension"),
});
