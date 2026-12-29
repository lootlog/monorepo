import { DialogForm } from "@/components/common/dialog-form";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import {
  getGetBingoBoardQueryKey,
  getListBingoBoardsQueryKey,
  useUpdateBingoTileProgress,
  useGetGuildMemberReferences,
  type BingoBoardDetailResponseDtoTilesItem,
  type UpdateBingoTileProgressDto,
} from "@lootlog/client/main";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { toast } from "@lootlog/ui/lib/toast";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

type BingoManualProgressDialogProps = {
  readonly guildId: string;
  readonly boardId: string;
  readonly tiles: ReadonlyArray<BingoBoardDetailResponseDtoTilesItem>;
  readonly initialTileId?: string | null;
  readonly initialMemberId?: number | null;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
};

type CompletedChoice = "auto" | "yes" | "no";

export const BingoManualProgressDialog = ({
  guildId,
  boardId,
  tiles,
  initialTileId,
  initialMemberId,
  open,
  onOpenChange,
}: BingoManualProgressDialogProps) => {
  const { t } = useTranslation();
  const fieldId = useId();
  const queryClient = useQueryClient();
  const updateProgress = useUpdateBingoTileProgress();

  const { data: members } = useGetGuildMemberReferences(
    { guildId },
    { includeInactive: false },
    { query: { enabled: open && Boolean(guildId) } },
  );

  const [memberId, setMemberId] = useState(
    initialMemberId ? String(initialMemberId) : "",
  );

  const [tileId, setTileId] = useState(initialTileId ?? tiles[0]?.id ?? "");

  const [currentCount, setCurrentCount] = useState("1");

  const [completedChoice, setCompletedChoice] =
    useState<CompletedChoice>("yes");

  const [note, setNote] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const parsedMemberId = Number(memberId);

    if (!Number.isFinite(parsedMemberId) || parsedMemberId <= 0 || !tileId) {
      return;
    }

    const parsedCount = Number(currentCount);

    const requestBody: UpdateBingoTileProgressDto = {
      memberId: parsedMemberId,
      note: note.trim() || null,
    };

    if (Number.isFinite(parsedCount) && currentCount.trim() !== "") {
      requestBody.currentCount = Math.max(0, Math.trunc(parsedCount));
    }

    if (completedChoice === "yes") {
      requestBody.completed = true;
    } else if (completedChoice === "no") {
      requestBody.completed = false;
    }

    try {
      await updateProgress.mutateAsync({
        pathParams: { guildId, boardId, tileId },
        data: requestBody,
      });

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: getListBingoBoardsQueryKey({ guildId }),
        }),
        queryClient.invalidateQueries({
          queryKey: getGetBingoBoardQueryKey({ guildId, boardId }),
        }),
      ]);

      toast.success(t("bingo.toasts.progressUpdated"));
      onOpenChange(false);
    } catch {
      toast.error(t("bingo.toasts.error"));
    }
  };

  const memberItems = (members ?? []).map((member) => ({
    value: String(member.id),
    label: member.name,
  }));

  const tileItems = tiles.map((tile) => ({
    value: tile.id,
    label: `${t("bingo.board.coord", { row: tile.row + 1, col: tile.col + 1 })} · ${tile.title}`,
  }));

  const completedItems = [
    { value: "yes" as const, label: t("bingo.manualDialog.completedYes") },
    { value: "auto" as const, label: t("bingo.manualDialog.completedAuto") },
    { value: "no" as const, label: t("bingo.manualDialog.completedNo") },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScrollableDialogContent width="lg">
        <IconDialogHeader
          icon={ClipboardCheck}
          title={t("bingo.manualDialog.title")}
          description={t("bingo.manualDialog.description")}
        />
        <DialogForm
          onSubmit={handleSubmit}
          cancelLabel={t("bingo.actions.cancel")}
          onCancel={() => onOpenChange(false)}
          confirmLabel={t("bingo.manualDialog.submit")}
          confirmDisabled={!memberId || !tileId}
          isPending={updateProgress.isPending}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${fieldId}-member`}>
              {t("bingo.manualDialog.member")}
            </Label>
            <Select
              items={memberItems}
              value={memberId}
              onValueChange={(value) => setMemberId(value ?? "")}
            >
              <SelectTrigger className="w-full" id={`${fieldId}-member`}>
                <SelectValue
                  placeholder={t("bingo.manualDialog.memberPlaceholder")}
                />
              </SelectTrigger>
              <SelectContent>
                {memberItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${fieldId}-tile`}>
              {t("bingo.manualDialog.tile")}
            </Label>
            <Select
              items={tileItems}
              value={tileId}
              onValueChange={(value) => setTileId(value ?? "")}
            >
              <SelectTrigger className="w-full" id={`${fieldId}-tile`}>
                <SelectValue
                  placeholder={t("bingo.manualDialog.tilePlaceholder")}
                />
              </SelectTrigger>
              <SelectContent>
                {tileItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${fieldId}-currentCount`}>
                {t("bingo.manualDialog.currentCount")}
              </Label>
              <Input
                id={`${fieldId}-currentCount`}
                type="number"
                min={0}
                max={100000}
                value={currentCount}
                onChange={(event) => setCurrentCount(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${fieldId}-completed`}>
                {t("bingo.manualDialog.completed")}
              </Label>
              <Select
                items={completedItems}
                value={completedChoice}
                onValueChange={(value) => {
                  if (value === "auto" || value === "yes" || value === "no") {
                    setCompletedChoice(value);
                  }
                }}
              >
                <SelectTrigger className="w-full" id={`${fieldId}-completed`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {completedItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${fieldId}-note`}>
              {t("bingo.manualDialog.note")}
            </Label>
            <Input
              id={`${fieldId}-note`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("bingo.manualDialog.notePlaceholder")}
              maxLength={200}
            />
          </div>
        </DialogForm>
      </ScrollableDialogContent>
    </Dialog>
  );
};
