import { Code } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { CopyStateIcon } from "@lootlog/ui/components/copy-state-icon";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useClipboardCopy } from "@lootlog/ui/hooks/use-clipboard-copy";
import { t } from "@/i18n/messages";
import { testItemGameCode } from "@/lib/test-item-game-code";
import type { TestItemDraft } from "@/lib/test-items";

const LAST_BAG_SLOT = 41;

type ItemGameCodeProps = {
  draft: TestItemDraft;
};

export function ItemGameCode({ draft }: ItemGameCodeProps) {
  const id = useId();
  const [slot, setSlot] = useState(0);
  const { state, copy } = useClipboardCopy();

  return (
    <SectionCard variant="band" aria-labelledby={`${id}-title`}>
      <SectionCardHeader
        variant="band"
        id={`${id}-title`}
        title={t("itemCreator.inGame")}
        actions={
          <Button
            type="button"
            size="xs"
            variant="outline"
            aria-describedby={`${id}-description`}
            onClick={() => void copy(testItemGameCode(draft, slot))}
          >
            <CopyStateIcon
              state={state}
              idleIcon={<Code aria-hidden="true" />}
            />
            <span aria-live="polite">
              {state === "copied"
                ? t("itemCreator.gameCodeCopied")
                : t("itemCreator.copyGameCode")}
            </span>
          </Button>
        }
      />
      <SectionCardContent variant="band" className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Label
            htmlFor={`${id}-slot`}
            className="font-normal whitespace-nowrap"
          >
            {t("itemCreator.bagSlot")}
          </Label>
          <Input
            id={`${id}-slot`}
            type="number"
            inputMode="numeric"
            min={0}
            max={LAST_BAG_SLOT}
            value={String(slot)}
            size="sm"
            className="w-16 tabular-nums"
            onChange={(event) =>
              setSlot(
                Math.min(
                  LAST_BAG_SLOT,
                  Math.max(0, Math.trunc(Number(event.target.value)) || 0),
                ),
              )
            }
          />
        </div>
        <p id={`${id}-description`} className="text-xs text-muted-foreground">
          {t("itemCreator.gameCodeDescription")}
        </p>
      </SectionCardContent>
    </SectionCard>
  );
}
