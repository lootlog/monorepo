import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { useId, useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Textarea } from "@lootlog/ui/components/textarea";
import { Pencil } from "lucide-react";
import { formatPoints, formatSignedPoints } from "../../utils/format-points";
import { parseEditablePoints } from "../../utils/parse-editable-points";

interface ManualPointsEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  currentPoints: number;
  isPending?: boolean;
  finalFocus?: ComponentProps<typeof ScrollableDialogContent>["finalFocus"];
  onSubmit: (values: {
    pointsDelta: number;
    comment?: string;
  }) => Promise<void>;
}

export const ManualPointsEditDialog = ({
  open,
  onOpenChange,
  title,
  description,
  currentPoints,
  isPending = false,
  finalFocus,
  onSubmit,
}: ManualPointsEditDialogProps) => {
  const { t } = useTranslation();
  const [pointsDeltaValue, setPointsDeltaValue] = useState("");
  const [commentValue, setCommentValue] = useState("");
  const formId = useId();
  const pointsInputId = useId();
  const commentInputId = useId();

  const [wasOpen, setWasOpen] = useState(open);

  if (wasOpen !== open) {
    setWasOpen(open);

    if (open) {
      setPointsDeltaValue("");
      setCommentValue("");
    }
  }

  const parsedPointsDelta = parseEditablePoints(pointsDeltaValue);

  const nextPoints =
    parsedPointsDelta === null
      ? currentPoints
      : Math.round((currentPoints + parsedPointsDelta) * 10000) / 10000;

  const isSubmitDisabled =
    parsedPointsDelta === null || parsedPointsDelta === 0 || isPending;

  const invalidDelta = Boolean(
    pointsDeltaValue && isSubmitDisabled && !isPending,
  );

  const errorId = useId();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitDisabled) {
      return;
    }

    try {
      await onSubmit({ pointsDelta: parsedPointsDelta, comment: commentValue });
      onOpenChange(false);
    } catch {}
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen);
      }}
    >
      <ScrollableDialogContent finalFocus={finalFocus}>
        <IconDialogHeader
          icon={Pencil}
          title={title}
          description={description}
        />
        <form
          id={formId}
          className="min-h-0 space-y-4 overflow-y-auto p-5"
          onSubmit={handleSubmit}
        >
          <div className="space-y-2">
            <Label htmlFor={pointsInputId}>
              {t("events.points.deltaLabel")}
            </Label>
            <Input
              id={pointsInputId}
              type="text"
              inputMode="decimal"
              className="tabular-nums"
              aria-invalid={invalidDelta}
              aria-describedby={invalidDelta ? errorId : undefined}
              disabled={isPending}
              value={pointsDeltaValue}
              onChange={(event) => setPointsDeltaValue(event.target.value)}
              placeholder={t("events.points.deltaPlaceholder")}
              autoFocus
            />
            {invalidDelta && (
              <p className="text-sm text-destructive" id={errorId} role="alert">
                {t("events.points.invalidDelta")}
              </p>
            )}
          </div>
          <div className="grid gap-2 text-sm tabular-nums sm:grid-cols-3">
            <div className="flex items-center justify-between gap-2 sm:block">
              <p className="text-xs text-muted-foreground">
                {t("events.points.currentValueLabel")}
              </p>
              <p className="font-semibold">{formatPoints(currentPoints)}</p>
            </div>
            <div className="flex items-center justify-between gap-2 sm:block">
              <p className="text-xs text-muted-foreground">
                {t("events.points.deltaPreviewLabel")}
              </p>
              <p className="font-semibold">
                {parsedPointsDelta === null
                  ? t("events.points.previewUnavailable")
                  : formatSignedPoints(parsedPointsDelta)}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 sm:block">
              <p className="text-xs text-muted-foreground">
                {t("events.points.resultValueLabel")}
              </p>
              <p className="font-semibold text-primary">
                {formatPoints(nextPoints)}
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor={commentInputId}>
              {t("events.points.commentLabel")}
            </Label>
            <Textarea
              id={commentInputId}
              value={commentValue}
              onChange={(event) => setCommentValue(event.target.value)}
              placeholder={t("events.points.commentPlaceholder")}
              maxLength={500}
              rows={4}
              disabled={isPending}
            />
          </div>
        </form>
        <DialogActionFooter
          confirmForm={formId}
          confirmDisabled={isSubmitDisabled}
          confirmLabel={t("common.save")}
          cancelLabel={t("common.cancel")}
          isPending={isPending}
          onCancel={() => onOpenChange(false)}
        />
      </ScrollableDialogContent>
    </Dialog>
  );
};
