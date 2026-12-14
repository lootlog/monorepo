import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  type BuildSearchEntry,
  BuildSearchContext,
  type BuildSearchJob,
  type BuildSearchTask,
  runningSearch,
} from "@/contexts/build-search-context";
import type { BuildSettings } from "@/lib/build-finder/build-run";

const KEPT_RESULTS = 10;

export function BuildSearchProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<readonly BuildSearchEntry[]>([]);
  const [settings, changeSettings] = useState<BuildSettings | null>(null);
  const running = useRef<AbortController | null>(null);
  const nextId = useRef(1);
  const isRunning = runningSearch(entries) !== undefined;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- asks the browser to confirm leaving the page while a build search runs
  useEffect(() => {
    if (!isRunning) return;

    const warn = (event: BeforeUnloadEvent) => event.preventDefault();

    window.addEventListener("beforeunload", warn);

    return () => window.removeEventListener("beforeunload", warn);
  }, [isRunning]);

  const change = (
    id: number,
    update: (entry: BuildSearchEntry) => BuildSearchEntry | null,
  ) =>
    setEntries((current) =>
      current.flatMap((entry) => {
        if (entry.id !== id) return [entry];

        const next = update(entry);

        return next ? [next] : [];
      }),
    );

  const start = (job: BuildSearchJob, task: BuildSearchTask) => {
    if (running.current) return null;

    const controller = new AbortController();
    const id = nextId.current;

    nextId.current += 1;
    running.current = controller;

    setEntries((current) =>
      [
        {
          ...job,
          id,
          startedAt: Date.now(),
          status: "running" as const,
          progress: null,
        },
        ...current,
      ].slice(0, KEPT_RESULTS),
    );

    void task({
      signal: controller.signal,
      onProgress: (progress) =>
        change(id, (entry) =>
          entry.status === "running" ? { ...entry, progress } : entry,
        ),
    })
      .catch(() => "failed" as const)
      .then((found) => {
        running.current = null;

        change(id, (entry) =>
          found === "aborted"
            ? null
            : found === "failed"
              ? { ...entry, status: "failed" }
              : { ...entry, status: "done", run: found, isApplied: false },
        );
      });

    return id;
  };

  return (
    <BuildSearchContext
      value={{
        entries,
        settings,
        changeSettings,
        start,
        cancel: () => running.current?.abort(),
        markApplied: (id, isApplied) =>
          change(id, (entry) =>
            entry.status === "done" ? { ...entry, isApplied } : entry,
          ),
        dismiss: (id) => change(id, () => null),
      }}
    >
      {children}
    </BuildSearchContext>
  );
}
