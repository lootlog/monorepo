export type OpenChangeReason =
  | "trigger-press"
  | "trigger-hover"
  | "trigger-focus"
  | "item-press"
  | "outside-press"
  | "escape-key"
  | "focus-out";

type OpenChangeDetails = {
  reason: OpenChangeReason;
  event: Event;
  cancel: () => void;
};

export type OpenChangeHandler = (
  open: boolean,
  details: OpenChangeDetails,
) => void;

export const requestOpenChange = (
  onOpenChange: OpenChangeHandler | undefined,
  open: boolean,
  reason: OpenChangeReason,
  event: Event,
) => {
  let canceled = false;

  onOpenChange?.(open, {
    reason,
    event,
    cancel: () => {
      canceled = true;
    },
  });

  return !canceled;
};
