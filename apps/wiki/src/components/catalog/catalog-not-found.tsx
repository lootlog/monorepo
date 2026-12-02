import type { ReactElement } from "react";
import { Button } from "@lootlog/ui/components/button";
import { PageState } from "@lootlog/ui/components/page-state";
import { SearchXIcon } from "lucide-react";
import {
  CENTERED_PAGE_STATE_CLASS,
  CenteredPageState,
} from "@/components/common/centered-page-state";
import { t } from "@/i18n/messages";

export function CatalogNotFound({
  title,
  backLink,
  backLabel,
}: {
  title: string;
  backLink: ReactElement;
  backLabel: string;
}) {
  return (
    <CenteredPageState>
      <PageState
        className={CENTERED_PAGE_STATE_CLASS}
        icon={<SearchXIcon />}
        title={title}
        description={t("catalog.notFoundDescription")}
      >
        <Button nativeButton={false} render={backLink}>
          {backLabel}
        </Button>
      </PageState>
    </CenteredPageState>
  );
}
