import { useId } from "react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@lootlog/ui/components/field";
import { blessingLevel } from "@lootlog/domain/elastic-level";
import { LevelInput } from "@/components/equipment/level-input";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import { ArticleSection } from "@/components/article/article-section";

type ItemElasticLevelSectionProps = {
  item: Pick<
    CatalogItemDtoOutput,
    "lvl" | "elasticLevel" | "type" | "stat" | "rarity"
  >;
  level: number;
  previewLevel: number | undefined;
  onPreviewLevelChange: (level: number | undefined) => void;
};

const blessingStatus = (
  level: number,
  previewLevel: number | undefined,
  setLevel: number | null,
) => {
  if (previewLevel !== undefined)
    return t("elastic.blessingPreviewLevel", { level });

  return setLevel === null
    ? t("elastic.blessingDefaultLevel", { level })
    : t("elastic.blessingLevel", { level });
};

export function ItemElasticLevelSection({
  item,
  level,
  previewLevel,
  onPreviewLevelChange,
}: ItemElasticLevelSectionProps) {
  const { set } = useEquipmentSet();
  const inputId = useId();
  const statusId = useId();

  const sourceLevel = blessingLevel(item);
  const isBlessing = sourceLevel !== undefined;

  if (!item.elasticLevel && !isBlessing) return null;

  const status = isBlessing
    ? blessingStatus(level, previewLevel, set.level)
    : previewLevel !== undefined
      ? t("elastic.previewLevel", { character: previewLevel, level })
      : set.level !== null
        ? t("elastic.itemLevel", { level })
        : t("elastic.defaultLevel", { level });

  return (
    <ArticleSection
      id="item-elastic-level"
      title={t("elastic.title")}
      description={
        isBlessing ? t("elastic.blessingDescription") : t("elastic.description")
      }
    >
      <Field className="max-w-60">
        <FieldLabel htmlFor={inputId}>{t("equipment.level")}</FieldLabel>
        <LevelInput
          id={inputId}
          aria-describedby={statusId}
          value={previewLevel}
          onChange={onPreviewLevelChange}
          placeholder={set.level === null ? undefined : String(set.level)}
        />
        <FieldDescription id={statusId} aria-live="polite">
          {status}
        </FieldDescription>
      </Field>
      {level === (sourceLevel ?? item.lvl) ? null : (
        <p className="text-xs text-pretty text-muted-foreground">
          {t("elastic.computed")}
        </p>
      )}
    </ArticleSection>
  );
}
