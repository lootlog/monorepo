import type { PlatformFeatureState } from "@lootlog/schema/platform-features";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { formatDateTime } from "@/lib/format";
import { featureText, text } from "@/lib/messages";
import { usePageAction } from "@/lib/use-page-action";
import { setPlatformFeature } from "@/server/platform-features";

export function PlatformFeatureSwitch({
  state,
}: {
  state: PlatformFeatureState;
}) {
  const { feature, enabled, changed } = state;
  const copy = featureText[feature];

  const { run } = usePageAction<{ action: "enable" | "disable" }>(
    ({ action }) =>
      setPlatformFeature({ data: { feature, enabled: action === "enable" } }),
    { done: (action) => text.featureNotice[action] },
  );

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-1 text-sm">
        <dt>
          {enabled ? (
            <Badge variant="ready">{text.featureEnabled}</Badge>
          ) : (
            <Badge variant="outline">{text.featureDisabled}</Badge>
          )}
        </dt>
        <dd className="text-muted-foreground">
          {enabled ? copy.whenEnabled : copy.whenDisabled}
        </dd>
        {changed === null ? null : (
          <dd className="text-muted-foreground">
            {text.featureChanged(
              changed.operatorName,
              formatDateTime(changed.at),
            )}
          </dd>
        )}
      </dl>
      <div>
        {enabled ? (
          <ConfirmDialog
            title={text.featureDisableTitle(copy.name)}
            description={copy.disableConfirm}
            confirmButtonLabel={text.featureDisable}
            cancelButtonLabel={text.cancel}
            onConfirm={() => run({ action: "disable" })}
            trigger={
              <Button variant="destructive">{text.featureDisable}</Button>
            }
          />
        ) : (
          <ConfirmDialog
            variant="default"
            title={text.featureEnableTitle(copy.name)}
            description={copy.enableConfirm}
            confirmButtonLabel={text.featureEnable}
            cancelButtonLabel={text.cancel}
            onConfirm={() => run({ action: "enable" })}
            trigger={<Button>{text.featureEnable}</Button>}
          />
        )}
      </div>
    </div>
  );
}
