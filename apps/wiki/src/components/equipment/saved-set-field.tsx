import { useRef, useState } from "react";
import { Pencil } from "lucide-react";
import type { UserEquipmentSetResponseDto } from "@lootlog/client/main";
import { cn } from "cn";
import { SavedSetFieldEditor } from "@/components/equipment/saved-set-field-editor";
import { t } from "@/i18n/messages";

type SavedSetFieldProps = {
  saved: UserEquipmentSetResponseDto;
  field: "name" | "description";
  className?: string;
};

const TRIGGER_CLASS =
  "group flex max-w-full cursor-text items-start gap-1.5 rounded-sm text-left focus-ring";

const PENCIL_CLASS =
  "mt-[0.3em] size-3.5 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-foreground group-focus-visible:text-foreground motion-reduce:transition-none";

export function SavedSetField({ saved, field, className }: SavedSetFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const refocusesTrigger = useRef(false);
  const value = saved[field];

  const attachTrigger = (trigger: HTMLButtonElement | null) => {
    if (!trigger || !refocusesTrigger.current) return;

    refocusesTrigger.current = false;
    trigger.focus();
  };

  if (isEditing) {
    return (
      <SavedSetFieldEditor
        saved={saved}
        field={field}
        className={className}
        onClose={(refocus) => {
          refocusesTrigger.current = refocus;
          setIsEditing(false);
        }}
      />
    );
  }

  if (field === "name") {
    return (
      <h2 className={cn("min-w-0 text-base font-semibold", className)}>
        <button
          ref={attachTrigger}
          type="button"
          aria-label={t("savedSets.editName", { name: value })}
          className={TRIGGER_CLASS}
          onClick={() => setIsEditing(true)}
        >
          <span className="min-w-0 truncate">{value}</span>
          <Pencil aria-hidden="true" className={PENCIL_CLASS} />
        </button>
      </h2>
    );
  }

  return (
    <button
      ref={attachTrigger}
      type="button"
      className={cn(TRIGGER_CLASS, "text-sm", className)}
      onClick={() => setIsEditing(true)}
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
