import { DialogForm } from "@/components/common/dialog-form";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import {
  getListBingoBoardsQueryKey,
  useCreateBingoBoard,
  type CreateBingoBoardDtoMode,
} from "@lootlog/client/main";
import { BINGO_DEFAULT_BOARD_SIZE } from "@lootlog/schema/bingo";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { Dialog } from "@lootlog/ui/components/dialog";
import { BingoGeneralFields } from "./bingo-general-fields";
import { Label } from "@lootlog/ui/components/label";
import { BingoModeField } from "./bingo-mode-field";
import { Switch } from "@lootlog/ui/components/switch";

import { toast } from "@lootlog/ui/lib/toast";
import { useQueryClient } from "@tanstack/react-query";
import { Grid3x3 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { BingoBoardSizeField } from "./bingo-board-size-field";
import type { BingoPoints } from "./bingo-points";
import { BingoPointsFields } from "./bingo-points-fields";

const DEFAULT_POINTS: BingoPoints = {
  pointsPerTile: 1,
  pointsPerLine: 5,
  firstCompleterBonus: 0,
  blackoutBonus: 10,
};

type BingoCreateDialogProps = {
  readonly guildId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onCreated: (boardId: string) => void;
};

export const BingoCreateDialog = ({
  guildId,
  open,
  onOpenChange,
  onCreated,
}: BingoCreateDialogProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const createBoard = useCreateBingoBoard();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [world, setWorld] = useState("");
  const [mode, setMode] = useState<CreateBingoBoardDtoMode>("RACE");
  const [size, setSize] = useState(BINGO_DEFAULT_BOARD_SIZE);
  const [points, setPoints] = useState<BingoPoints>(DEFAULT_POINTS);
  const [populateStarterTiles, setPopulateStarterTiles] = useState(true);

  const starterId = useId();

  const reset = () => {
    setName("");
    setDescription("");
    setWorld("");
    setMode("RACE");
    setSize(BINGO_DEFAULT_BOARD_SIZE);
    setPoints(DEFAULT_POINTS);
    setPopulateStarterTiles(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const trimmedName = name.trim();

    if (!trimmedName) return;

    try {
      const created = await createBoard.mutateAsync({
        pathParams: { guildId },
        data: {
          name: trimmedName,
          description: description.trim() || null,
          world: world.trim() || null,
          mode,
          size,
          ...points,
          populateStarterTiles,
        },
      });

      await queryClient.invalidateQueries({
        queryKey: getListBingoBoardsQueryKey({ guildId }),
      });

      toast.success(t("bingo.toasts.created"));
      reset();
      onOpenChange(false);
      onCreated(created.board.id);
    } catch {
      toast.error(t("bingo.toasts.error"));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!createBoard.isPending) onOpenChange(nextOpen);
      }}
    >
      <ScrollableDialogContent width="2xl">
        <IconDialogHeader
          icon={Grid3x3}
          title={t("bingo.createDialog.title")}
          description={t("bingo.createDialog.description")}
        />
        <DialogForm
          onSubmit={handleSubmit}
          cancelLabel={t("bingo.actions.cancel")}
          onCancel={() => onOpenChange(false)}
          confirmLabel={
            createBoard.isPending
              ? t("bingo.actions.creating")
              : t("bingo.actions.createBoard")
          }
          confirmDisabled={!name.trim()}
          isPending={createBoard.isPending}
        >
          <BingoGeneralFields
            name={{
              value: name,
              onChange: (event) => setName(event.target.value),
              required: true,
            }}
            world={{
              value: world,
              onChange: (event) => setWorld(event.target.value),
            }}
            description={{
              value: description,
              onChange: (event) => setDescription(event.target.value),
            }}
          />
          <BingoModeField value={mode} onChange={setMode} />
          <BingoBoardSizeField value={size} onChange={setSize} />

          <BingoPointsFields
            inputFor={(field) => ({
              value: points[field],
              onChange: (event) =>
                setPoints((previous) => ({
                  ...previous,
                  [field]: Math.max(0, Number(event.target.value) || 0),
                })),
            })}
          />

          <div className="flex items-center justify-between gap-3 border-t pt-4">
            <Label
              htmlFor={starterId}
              className="cursor-pointer text-sm leading-5"
            >
              {t("bingo.createDialog.populateStarter")}
            </Label>
            <Switch
              id={starterId}
              checked={populateStarterTiles}
              onCheckedChange={setPopulateStarterTiles}
            />
          </div>
        </DialogForm>
      </ScrollableDialogContent>
    </Dialog>
  );
};
