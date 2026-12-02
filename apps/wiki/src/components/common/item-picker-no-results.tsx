import { SearchX } from "lucide-react";
import { t } from "@/i18n/messages";

export function ItemPickerNoResults() {
  return (
    <p className="flex flex-col items-center gap-3 px-6 py-8 text-center text-sm text-muted-foreground">
      <SearchX aria-hidden="true" className="size-5" />
      {t("setPicker.noResults")}
    </p>
  );
}
