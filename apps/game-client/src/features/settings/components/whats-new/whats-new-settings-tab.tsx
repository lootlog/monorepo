import { formatWeekRange, isCurrentWeek } from "@lootlog/changelog/changelog";
import { useEffect, useState } from "react";
import { LANGUAGE, useTranslation } from "@/i18n/translation";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { Button } from "@/components/ui/button";
import { openLootlogApp } from "@/lib/open-lootlog-app";
import { useWhatsNew } from "./use-whats-new";
import { WhatsNewEntry } from "./whats-new-entry";

const LISTED_WEEK_COUNT = 4;

export const WhatsNewSettingsTab = () => {
  const { t } = useTranslation();
  const { weeks, unreadIds, markAllSeen } = useWhatsNew();

  const [unreadOnOpen] = useState(unreadIds);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- marks the changelog read in local storage while the tab is on screen
  useEffect(() => {
    markAllSeen();
  });

  return (
    <SettingsTabLayout>
      {weeks.slice(0, LISTED_WEEK_COUNT).map((week, index) => (
        <SettingsSection
          key={week.weekStart}
          controlId={index === 0 ? "whats-new" : undefined}
          contentClassName="ll:gap-0"
          title={
            isCurrentWeek(week.weekStart)
              ? t("settings.whatsNew.thisWeek")
              : formatWeekRange(week.weekStart, LANGUAGE)
          }
        >
          {[...week.entries, ...week.fixes].map((item) => (
            <WhatsNewEntry
              key={item.id}
              item={item}
              isUnread={unreadOnOpen.includes(item.id)}
            />
          ))}
        </SettingsSection>
      ))}
      <Button
        variant="outline"
        size="sm"
        className="ll:self-start"
        onClick={() => openLootlogApp("/@me/whats-new")}
      >
        {t("settings.whatsNew.allChanges")}
      </Button>
    </SettingsTabLayout>
  );
};
