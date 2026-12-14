import { UserRound } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";

export function FightSideProfession() {
  const { set, setCharacter } = useEquipmentSet();

  return (
    <div className="flex items-center justify-center py-10">
      <EmptyState
        icon={UserRound}
        title={t("fightPage.pickProfession.title")}
        description={t("fightPage.pickProfession.description")}
        action={
          <div
            role="group"
            aria-label={t("equipment.profession")}
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {PROFESSION_SHORTNAMES.map((profession) => (
              <Button
                key={profession}
                size="sm"
                variant="outline"
                onClick={() => setCharacter({ profession, level: set.level })}
              >
                {t(`filters.professions.${profession}`)}
              </Button>
            ))}
          </div>
        }
      />
    </div>
  );
}
