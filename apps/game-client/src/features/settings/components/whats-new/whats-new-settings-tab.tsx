import { getFixedT } from "@/i18n/translation";
import { SettingsSection } from "@/features/settings/components/shared/settings-section";
import { SettingsTabLayout } from "@/features/settings/components/shared/settings-tab-layout";
import { Button } from "@/components/ui/button";
import { useWhatsNew } from "./use-whats-new";
import { WhatsNewWeeks } from "./whats-new-weeks";

const t = getFixedT();

const tCommon = getFixedT("common");

export const WhatsNewSettingsTab = () => {
  const { weeks, hasFailed, retry } = useWhatsNew({ fetchNow: true });

  if (weeks.length > 0) {
    return (
      <SettingsTabLayout>
        <WhatsNewWeeks />
      </SettingsTabLayout>
    );
  }

  return (
    <SettingsTabLayout>
      <SettingsSection
        controlId="whats-new"
        title={t("settings.whatsNew.title")}
        contentClassName="ll:px-2"
      >
        {hasFailed ? (
          <>
            <p
              role="alert"
              className="ll:m-0 ll:text-xs ll:text-muted-foreground"
            >
              {t("settings.whatsNew.loadFailed")}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="ll:self-start"
              onClick={retry}
            >
              {tCommon("actions.retry")}
            </Button>
          </>
        ) : (
          <p
            role="status"
            className="ll:m-0 ll:text-xs ll:text-muted-foreground"
          >
            {tCommon("async.loading")}
          </p>
        )}
      </SettingsSection>
    </SettingsTabLayout>
  );
};
