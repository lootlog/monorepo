import { type ChangeEvent, type KeyboardEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Pencil } from "lucide-react";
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

type SavedSetFieldProps = {
  saved: UserEquipmentSetResponseDto;
  field: "name" | "description";
  className?: string;
};

const TRIGGER_CLASS =
  "group flex max-w-full cursor-text items-start gap-1.5 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring";

const PENCIL_CLASS =
  "mt-[0.3em] size-3.5 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-foreground group-focus-visible:text-foreground motion-reduce:transition-none";

export function SavedSetField({ saved, field, className }: SavedSetFieldProps) {
  const { update } = useSavedEquipmentSetMutations();
  const [draft, setDraft] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isName = field === "name";
  const value = saved[field];

  const close = (refocus: boolean) => {
    flushSync(() => setDraft(null));
    update.reset();

    if (refocus) triggerRef.current?.focus();
  };

  const commit = (refocus: boolean) => {
    if (draft === null || update.isPending) return;

    const next = draft.trim();

    if (next === value || (isName && next === "")) return close(refocus);

    update.mutate(
      {
        pathParams: { setId: saved.id },
        data: isName ? { name: next } : { description: next },
      },
      { onSuccess: () => close(refocus) },
    );
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      commit(true);
    }
  };

  if (draft !== null) {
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
          {update.isError
            ? t("savedSets.saveFailed")
            : isName
              ? t("savedSets.editNameHint")
              : t("savedSets.editDescriptionHint")}
        </p>
      </div>
    );
  }

  if (isName) {
    return (
      <h2 className={cn("min-w-0 text-base font-semibold", className)}>
        <button
          ref={triggerRef}
          type="button"
          aria-label={t("savedSets.editName", { name: value })}
          className={TRIGGER_CLASS}
          onClick={() => setDraft(value)}
        >
          <span className="min-w-0 truncate">{value}</span>
          <Pencil aria-hidden="true" className={PENCIL_CLASS} />
        </button>
      </h2>
    );
  }

  return (
    <button
      ref={triggerRef}
      type="button"
      className={cn(TRIGGER_CLASS, "text-sm", className)}
      onClick={() => setDraft(value)}
    >
      {value === "" ? (
        <span className="text-muted-foreground underline-offset-4 group-hover:text-foreground group-hover:underline">
          {t("savedSets.addDescription")}
        </span>
      ) : (
        <>
          <span className="sr-only">{t("savedSets.editDescription")}</span>
          <span className="min-w-0 break-words whitespace-pre-line">
            {value}
          </span>
          <Pencil aria-hidden="true" className={PENCIL_CLASS} />
        </>
      )}
    </button>
  );
}
