import { useNavigate } from "@tanstack/react-router";
import { Backpack, Swords } from "lucide-react";
import type { UserEquipmentSetResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { Card } from "@lootlog/ui/components/card";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import {
  decodeEquipmentSet,
  OPPONENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { savedSetSummary } from "@/lib/saved-set-summary";
import { SavedSetField } from "./saved-set-field";
import { SavedSetMenu } from "./saved-set-menu";
import { SetPreview } from "./set-preview";

type SavedCharacterCardProps = {
  saved: UserEquipmentSetResponseDto;
  onDeleted: () => void;
};

export function SavedCharacterCard({
  saved,
  onDeleted,
}: SavedCharacterCardProps) {
  const { replace } = useEquipmentSet();
  const navigate = useNavigate();
  const stored = decodeEquipmentSet(saved.code);
  const fightHref = `/simulator?${new URLSearchParams({ [OPPONENT_SET_PARAM]: saved.code })}`;

  return (
    <Card
      variant="flat"
      className="gap-4 px-5"
      aria-label={saved.name}
      role="article"
    >
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <SavedSetField saved={saved} field="name" />
          <p className="truncate text-sm text-muted-foreground">
            {savedSetSummary(stored)}
          </p>
        </div>
        <SavedSetMenu saved={saved} onDeleted={onDeleted} />
      </div>
      <SavedSetField saved={saved} field="description" />
      <SetPreview set={stored} />
      <div className="mt-auto flex flex-wrap gap-2 *:grow">
        <Button
          type="button"
          onClick={() => {
            replace(stored);
            void navigate({ to: "/set" });
          }}
        >
          <Backpack aria-hidden="true" />
          {t("savedSets.loadToSet")}
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<a href={fightHref} />}
        >
          <Swords aria-hidden="true" />
          {t("savedSets.fightAsOpponent")}
        </Button>
      </div>
    </Card>
  );
}
