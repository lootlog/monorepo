import { ClipboardList, Download } from "lucide-react";
import { useId, useState } from "react";
import type { CreatedItem } from "@lootlog/domain/item-creation";
import { readCreatedItemStat } from "@lootlog/domain/item-creation-reading";
import { Button } from "@lootlog/ui/components/button";
import { CopyStateIcon } from "@lootlog/ui/components/copy-state-icon";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { Textarea } from "@lootlog/ui/components/textarea";
import { useClipboardCopy } from "@lootlog/ui/hooks/use-clipboard-copy";
import { t } from "@/i18n/messages";

type ItemStatFieldProps = {
  item: CreatedItem;
  stat: string;
  initialUnmatched?: ReadonlyArray<string>;
  onLoad: (item: CreatedItem) => void;
};

export function ItemStatField({
  item,
  stat,
  initialUnmatched = [],
  onLoad,
}: ItemStatFieldProps) {
  const id = useId();
  const [pasted, setPasted] = useState<string | null>(null);
  const [unmatched, setUnmatched] = useState(initialUnmatched);
  const { state, copy } = useClipboardCopy();
  const text = pasted ?? stat;

  return (
    <SectionCard variant="band" aria-labelledby={`${id}-title`}>
      <SectionCardHeader
        variant="band"
        id={`${id}-title`}
        title={t("itemCreator.stat")}
        actions={
          <>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={pasted === null}
              icon={<Download aria-hidden="true" />}
              onClick={() => {
                const read = readCreatedItemStat(text, item);

                onLoad(read.item);
                setUnmatched(read.unmatched);
                setPasted(null);
              }}
            >
              {t("itemCreator.loadStat")}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void copy(stat)}
            >
              <CopyStateIcon
                state={state}
                idleIcon={<ClipboardList aria-hidden="true" />}
              />
              <span aria-live="polite">
                {state === "copied"
                  ? t("itemCreator.statCopied")
                  : t("itemCreator.copyStat")}
              </span>
            </Button>
          </>
        }
      />
      <SectionCardContent variant="band" className="flex flex-col gap-2">
        <Textarea
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-description`}
          value={text}
          rows={4}
          spellCheck={false}
          className="min-h-0 resize-y font-mono text-xs break-all"
          onChange={(event) => setPasted(event.target.value)}
        />
        <p
          id={`${id}-description`}
          role={unmatched.length > 0 ? "alert" : undefined}
          className={
            unmatched.length > 0
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
        >
          {unmatched.length > 0
            ? t("itemCreator.statUnmatched", { stats: unmatched.join(", ") })
            : t("itemCreator.statDescription")}
        </p>
      </SectionCardContent>
    </SectionCard>
  );
}
