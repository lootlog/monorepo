import { isNumber, isString } from "es-toolkit";
import { isObjectRecord } from "@lootlog/schema/records";

const REPORTED_SCRIPT_MS = 50;

export function monitorLongFrames(): () => void {
  if (!PerformanceObserver.supportedEntryTypes.includes("long-animation-frame"))
    return () => {};

  const ownOrigin = new URL(import.meta.url).origin;

  const observer = new PerformanceObserver((list) => {
    for (const frame of list.getEntries()) {
      if (!("scripts" in frame) || !Array.isArray(frame.scripts)) continue;

      const ownScripts = [];
      let ownDuration = 0;

      for (const timing of frame.scripts) {
        if (!isObjectRecord(timing)) continue;

        const {
          sourceURL,
          duration,
          invoker,
          sourceFunctionName,
          sourceCharPosition,
        } = timing;

        if (
          !isString(sourceURL) ||
          !sourceURL.startsWith(ownOrigin) ||
          !isNumber(duration) ||
          !Number.isFinite(duration) ||
          !isString(invoker) ||
          !isString(sourceFunctionName) ||
          !isNumber(sourceCharPosition)
        )
          continue;

        ownDuration += duration;
        ownScripts.push({
          duration: Math.round(duration),
          invoker,
          source: `${sourceFunctionName || "(anonymous)"} ${sourceURL}:${sourceCharPosition}`,
        });
      }

      if (ownDuration < REPORTED_SCRIPT_MS) continue;

      console.warn(
        `[lootlog] long frame: ${Math.round(ownDuration)} ms of ${Math.round(frame.duration)} ms in Lootlog scripts`,
        ownScripts,
      );
    }
  });

  observer.observe({ type: "long-animation-frame", buffered: true });

  return () => observer.disconnect();
}
