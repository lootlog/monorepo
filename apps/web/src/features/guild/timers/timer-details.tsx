import { TextLink } from "@lootlog/ui/components/text-link";
import type { TimerResponseDto } from "@lootlog/client/main";
import type { TimerPhase } from "@lootlog/domain/timers";
import { BookOpen } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { wikiNpcUrl } from "@lootlog/domain/wiki-links";
import { TimerSpawnTimes } from "./timer-spawn-times";
import { WORKSPACE_LIST_TITLE_CLASS } from "@lootlog/ui/lib/list-tile";

type TimerDetailsProps = {
  timer: TimerResponseDto;
  phase: TimerPhase;
};

export const TimerDetails: FC<TimerDetailsProps> = ({ timer, phase }) => {
  const { t } = useTranslation();

  return (
    <>
      <h3 className={WORKSPACE_LIST_TITLE_CLASS}>
        {timer.npc?.name ?? timer.timerKey}
      </h3>
      <TimerSpawnTimes
        minSpawnTime={timer.minSpawnTime}
        maxSpawnTime={timer.maxSpawnTime}
        entranceClosesAt={phase === "entrance" ? timer.entranceClosesAt : null}
      />
      {timer.npc && (
        <div className="border-t border-border pt-1">
          <TextLink
            href={wikiNpcUrl(timer.npc)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 text-xs"
          >
            <BookOpen aria-hidden="true" className="size-3.5" />
            {t("timers.details.showOnWiki")}
            <span className="sr-only">{t("ui.externalLink.newTab")}</span>
          </TextLink>
        </div>
      )}
    </>
  );
};
