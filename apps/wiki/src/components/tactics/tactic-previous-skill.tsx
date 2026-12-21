import { Button } from "@lootlog/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@lootlog/ui/components/combobox";
import { t } from "@/i18n/messages";
import { matchesAllWords } from "@/lib/highlight-segments";
import { usePreviousSkills } from "./use-previous-skills";

export function TacticPreviousSkill({
  skillId,
  onChange,
}: {
  skillId: number;
  onChange: (skillId: number) => void;
}) {
  const { data: skills, isError, refetch } = usePreviousSkills(true);

  if (!skills) {
    return isError ? (
      <Button type="button" size="sm" onClick={() => void refetch()}>
        {t("skills.tactics.retrySkills")}
      </Button>
    ) : (
      <span role="status">{t("skills.tactics.loadingSkills")}</span>
    );
  }

  return (
    <Combobox
      items={skills}
      value={skills.find((skill) => skill.id === skillId) ?? null}
      itemToStringLabel={(skill) => skill.name}
      itemToStringValue={(skill) => String(skill.id)}
      filter={(skill, query) => matchesAllWords(skill.name, query)}
      onValueChange={(skill) => {
        if (skill) onChange(skill.id);
      }}
    >
      <ComboboxInput
        aria-label={t("skills.tactics.conditions.previous")}
        placeholder={t("skills.tactics.findSkill")}
        className="w-full"
        autoComplete="off"
      />
      <ComboboxContent>
        <ComboboxEmpty>{t("skills.tactics.noSkills")}</ComboboxEmpty>
        <ComboboxList aria-label={t("skills.tactics.conditions.previous")}>
          {(skill: (typeof skills)[number]) => (
            <ComboboxItem key={skill.id} value={skill}>
              {skill.name}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
