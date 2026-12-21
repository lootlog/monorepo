import { Button } from "@lootlog/ui/components/button";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

export function EventListDelete({
  name,
  onClick,
}: {
  name: string;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const label = t("events.deleteNamed", { name });

  return (
    <Button
      variant="ghost-destructive"
      size="icon-sm"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Trash2 className="size-4" />
    </Button>
  );
}
