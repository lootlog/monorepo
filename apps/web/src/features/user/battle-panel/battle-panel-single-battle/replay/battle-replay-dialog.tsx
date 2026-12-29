import "./battle-replay.css";
import { DETAIL_BAR_BUTTON } from "@/components/common/detail-bar-buttons";
import type { Battle, RawBattle } from "@/lib/api/battlelog-types";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@lootlog/ui/components/dialog";
import { Clapperboard } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BattleReplayStudio } from "./battle-replay-studio";

type BattleReplayDialogProps = {
  readonly battle: Battle;
  readonly rawBattle: RawBattle | undefined;
};

export function BattleReplayDialog({
  battle,
  rawBattle,
}: BattleReplayDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            {...DETAIL_BAR_BUTTON}
            loading={!rawBattle}
            icon={<Clapperboard className="size-4" />}
          >
            {t("battlePanel.single.replay.openButton")}
          </Button>
        }
      />
      <DialogContent className="battle-replay-dialog flex flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 flex-row items-center justify-between gap-2 border-b min-h-14 px-4 py-3 pr-12">
          <DialogTitle className="px-0 pt-0 text-base">
            {t("battlePanel.single.replay.dialogTitle")}
          </DialogTitle>
        </DialogHeader>
        {open && rawBattle ? (
          <BattleReplayStudio battle={battle} rawBattle={rawBattle} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
