import type { ComponentProps } from "react";
import { DialogActionFooter } from "./dialog-action-footer";

type DialogFormProps = Pick<
  ComponentProps<"form">,
  "children" | "onSubmit" | "noValidate"
> &
  Pick<
    ComponentProps<typeof DialogActionFooter>,
    | "cancelLabel"
    | "confirmLabel"
    | "confirmIcon"
    | "confirmDisabled"
    | "isPending"
    | "onCancel"
  >;

export const DialogForm = ({
  children,
  onSubmit,
  noValidate,
  ...actions
}: DialogFormProps) => (
  <form
    className="flex min-h-0 flex-col"
    onSubmit={onSubmit}
    noValidate={noValidate}
  >
    <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
      {children}
    </div>
    <DialogActionFooter {...actions} />
  </form>
);
