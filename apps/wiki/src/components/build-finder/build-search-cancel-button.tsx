import { Square } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { t } from "@/i18n/messages";

type BuildSearchCancelButtonProps = {
  onCancel: () => void;
};

export function BuildSearchCancelButton({
  onCancel,
}: BuildSearchCancelButtonProps) {
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" size="sm" variant="outline">
          <Square aria-hidden="true" />
          {t("fightPage.cancel")}
        </Button>
      }
      title={t("buildFinder.cancelConfirm.title")}
      description={t("buildFinder.cancelConfirm.description")}
      confirmButtonLabel={t("buildFinder.cancelConfirm.confirm")}
      cancelButtonLabel={t("buildFinder.cancelConfirm.keep")}
      onConfirm={onCancel}
    />
  );
}
