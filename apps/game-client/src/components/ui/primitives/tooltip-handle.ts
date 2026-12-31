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

let hideActiveTooltip: ((event: Event) => void) | null = null;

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
    state = next;

    for (const listener of listeners) listener();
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
        state = { ...state, trigger };
      }

      return () => {
        if (!state.open || state.trigger !== trigger) return;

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

      const hideThis = (hidingEvent: Event) => {
        if (
          state.open &&
          requestOpenChange(
            controller?.onOpenChange,
            false,
            "trigger-hover",
            hidingEvent,
          )
        ) {
          setState({ ...state, open: false });
        }
      };

      if (!state.open) hideActiveTooltip?.(event);

      hideActiveTooltip = hideThis;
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
    hide: (
      trigger: HTMLElement | null,
      reason: OpenChangeReason,
      event: Event,
    ) => {
      if (!state.open || (trigger && state.trigger !== trigger)) return;

      if (requestOpenChange(controller?.onOpenChange, false, reason, event)) {
        setState({ ...state, open: false });
      }
    },
  };
};

export type TooltipHandle<Payload = undefined> = ReturnType<
  typeof createTooltipHandle<Payload>
>;
