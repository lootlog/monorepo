import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Spinner } from "@lootlog/ui/components/spinner";
import { t } from "@/i18n/messages";

type ItemPickerStateProps = {
  isError: boolean;
  isPending: boolean;
  children: ReactNode;
};

export function ItemPickerState({
  isError,
  isPending,
  children,
}: ItemPickerStateProps) {
  if (isError) {
    return (
      <p
        role="alert"
        className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center text-sm text-muted-foreground"
      >
        <CircleAlert aria-hidden="true" className="size-5 text-destructive" />
        {t("quickSearch.error")}
      </p>
    );
  }

  if (isPending) {
    return (
      <p className="flex flex-1 items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
        <Spinner className="size-4" />
        {t("quickSearch.loading")}
      </p>
    );
  }

  return children;
}
