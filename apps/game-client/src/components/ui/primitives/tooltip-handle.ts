import {
  requestOpenChange,
  type OpenChangeHandler,
  type OpenChangeReason,
} from "./open-change";

type TooltipState<Payload> = {
  open: boolean;
  trigger: HTMLElement | null;
  payload: Payload | undefined;
  reason: OpenChangeReason;
};

type TooltipController = {
  disabled: boolean;
  onOpenChange: OpenChangeHandler | undefined;
};

type HideTooltip = (
  trigger: HTMLElement | null,
  reason: OpenChangeReason,
  event: Event,
) => void;

let hideActiveTooltip: HideTooltip | null = null;

export const createTooltipHandle = <Payload = undefined>() => {
  let state: TooltipState<Payload> = {
    open: false,
    trigger: null,
    payload: undefined,
    reason: "trigger-hover",
  };

  let controller: TooltipController | null = null;

  const listeners = new Set<() => void>();

  const setState = (next: TooltipState<Payload>) => {
    if (!next.open && hideActiveTooltip === hide) hideActiveTooltip = null;
    state = next;

    for (const listener of listeners) listener();
  };

  const hide: HideTooltip = (trigger, reason, event) => {
    if (!state.open || (trigger && state.trigger !== trigger)) return;

    if (requestOpenChange(controller?.onOpenChange, false, reason, event)) {
      setState({ ...state, open: false });
    }
  };

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    control: (next: TooltipController) => {
      controller = next;
    },
    anchorTo: (trigger: HTMLElement | null) => {
      if (!trigger) return undefined;

      if (!state.open && state.trigger !== trigger) {
        state = { ...state, trigger, payload: undefined };
      }

      return () => {
        if (state.trigger !== trigger) return;

        queueMicrotask(() => {
          if (state.trigger !== trigger || trigger.isConnected) return;

          setState({
            ...state,
            open: false,
            trigger: null,
            payload: undefined,
          });
        });
      };
    },
    show: (
      trigger: HTMLElement,
      payload: Payload | undefined,
      reason: OpenChangeReason,
      event: Event,
    ) => {
      if (!controller || controller.disabled || !trigger.isConnected) return;

      if (state.open && state.trigger === trigger) return;

      if (!requestOpenChange(controller.onOpenChange, true, reason, event)) {
        return;
      }

      if (!state.open) hideActiveTooltip?.(null, "trigger-hover", event);

      hideActiveTooltip = hide;
      setState({ open: true, trigger, payload, reason });
    },
    refresh: (trigger: HTMLElement, payload: Payload | undefined) => {
      if (
        state.open &&
        state.trigger === trigger &&
        state.payload !== payload
      ) {
        setState({ ...state, payload });
      }
    },
    hide,
  };
};

export type TooltipHandle<Payload = undefined> = ReturnType<
  typeof createTooltipHandle<Payload>
>;
