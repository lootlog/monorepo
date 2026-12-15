import { t } from "@/i18n/messages";

type BuildStageTrackProps = {
  stageCount: number;
  share: number;
};

export function BuildStageTrack({ stageCount, share }: BuildStageTrackProps) {
  const segments = Array.from({ length: Math.max(1, stageCount) }, (_, index) =>
    Math.min(1, Math.max(0, share * Math.max(1, stageCount) - index)),
  );

  return (
    <div
      role="progressbar"
      aria-label={t("buildFinder.progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      className="flex gap-1"
    >
      {segments.map((fill, index) => (
        <span
          // oxlint-disable-next-line react/no-array-index-key -- segments are positional and a stage can repeat
          key={index}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
            style={{ width: `${fill * 100}%` }}
          />
        </span>
      ))}
    </div>
  );
}
