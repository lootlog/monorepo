import { type ComponentProps, type ReactElement, useId, useRef } from "react";
import { useTranslation } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  preservePopoverOnMenuPress,
} from "@/components/ui/popover";

type PopoverContentProps = ComponentProps<typeof PopoverContent>;

type ConfirmPopoverProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactElement;
  anchor?: PopoverContentProps["anchor"];
  side?: PopoverContentProps["side"];
  align?: PopoverContentProps["align"];
  finalFocus?: PopoverContentProps["finalFocus"];
  title: string;
  description?: string;
  confirmLabel: string;
  confirmVariant?: ComponentProps<typeof Button>["variant"];
  pending?: boolean;
  onConfirm: () => void;
};

export const ConfirmPopover = ({
  open,
  onOpenChange,
  trigger,
  anchor,
  side = "top",
  align = "start",
  finalFocus,
  title,
  description,
  confirmLabel,
  confirmVariant = "destructive",
  pending = false,
  onConfirm,
}: ConfirmPopoverProps) => {
  const { t } = useTranslation("common");
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Popover
      open={open}
      onOpenChange={preservePopoverOnMenuPress((nextOpen) =>
        onOpenChange(nextOpen),
      )}
    >
      {trigger ? <PopoverTrigger asChild>{trigger}</PopoverTrigger> : null}
      <PopoverContent
        anchor={anchor}
        side={side}
        align={align}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="ll:w-64"
        initialFocus={cancelRef}
        finalFocus={finalFocus}
        onKeyDown={(event) => {
          event.stopPropagation();

          if (event.key === "Escape") {
            event.preventDefault();
            onOpenChange(false);
          }
        }}
        onKeyUp={(event) => event.stopPropagation()}
      >
        <div className="ll:flex ll:flex-col ll:gap-2">
          <div className="ll:flex ll:flex-col ll:gap-1">
            <h2
              id={titleId}
              className="ll:m-0 ll:text-xs ll:font-semibold ll:text-popover-foreground"
            >
              {title}
            </h2>
            {description ? (
              <p
                id={descriptionId}
                className="ll:m-0 ll:text-[11px] ll:text-muted-foreground"
              >
                {description}
              </p>
            ) : null}
          </div>
          <div className="ll:flex ll:justify-end ll:gap-2">
            <Button
              ref={cancelRef}
              size="xs"
              variant="menu"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              {t("actions.cancel")}
            </Button>
            <Button
              size="xs"
              variant={confirmVariant}
              type="button"
              loading={pending}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
