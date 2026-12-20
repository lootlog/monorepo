import { type ChangeEvent, type KeyboardEvent, useState } from "react";
import type { UserEquipmentSetResponseDto } from "@lootlog/client/main";
import {
  EQUIPMENT_SET_DESCRIPTION_MAX_LENGTH,
  EQUIPMENT_SET_NAME_MAX_LENGTH,
} from "@lootlog/schema/equipment-sets";
import { Input } from "@lootlog/ui/components/input";
import { Textarea } from "@lootlog/ui/components/textarea";
import { cn } from "cn";
import { useSavedEquipmentSetMutations } from "@/hooks/use-saved-equipment-sets";
import { t } from "@/i18n/messages";

type SavedSetFieldEditorProps = {
  saved: UserEquipmentSetResponseDto;
  field: "name" | "description";
  className?: string;
  onClose: (refocus: boolean) => void;
};

const hintOf = (isName: boolean, hasFailed: boolean) => {
  if (hasFailed) return t("savedSets.saveFailed");

  return isName
    ? t("savedSets.editNameHint")
    : t("savedSets.editDescriptionHint");
};

export function SavedSetFieldEditor({
  saved,
  field,
  className,
  onClose,
}: SavedSetFieldEditorProps) {
  const { update } = useSavedEquipmentSetMutations();
  const isName = field === "name";
  const value = saved[field];
  const [draft, setDraft] = useState(value);

  const commit = (refocus: boolean) => {
    if (update.isPending) return;

    const next = draft.trim();

    if (next === value || (isName && next === "")) return onClose(refocus);

    update.mutate(
      {
        pathParams: { setId: saved.id },
        data: isName ? { name: next } : { description: next },
      },
      { onSuccess: () => onClose(refocus) },
    );
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
    } else if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      commit(true);
    }
  };

  const editorProps = {
    value: draft,
    autoFocus: true,
    disabled: update.isPending,
    "aria-label": isName
      ? t("savedSets.nameLabel")
      : t("savedSets.descriptionLabel"),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(event.target.value),
    onBlur: () => commit(false),
    onKeyDown: handleKeyDown,
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {isName ? (
        <Input
          {...editorProps}
          maxLength={EQUIPMENT_SET_NAME_MAX_LENGTH}
          className="h-8 text-base font-semibold"
        />
      ) : (
        <Textarea
          {...editorProps}
          rows={3}
          maxLength={EQUIPMENT_SET_DESCRIPTION_MAX_LENGTH}
          placeholder={t("savedSets.descriptionPlaceholder")}
          className="text-sm"
        />
      )}
      <p
        className={cn(
          "text-xs",
          update.isError ? "text-destructive" : "text-muted-foreground",
        )}
        role={update.isError ? "alert" : undefined}
      >
        {hintOf(isName, update.isError)}
      </p>
    </div>
  );
}
