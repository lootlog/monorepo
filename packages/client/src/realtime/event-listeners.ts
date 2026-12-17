import type {
  ReceivedServerEvent as ServerEvent,
  ServerEventPayload,
} from "@lootlog/protocol/realtime";
import { notifyListeners } from "./notify-listeners.js";

type Listener<Payload> = (payload: Payload) => void;

export function unwrapOrganizationEvent<Event extends ServerEvent>(
  event: Event,
): ServerEventPayload<Event["type"]>;
export function unwrapOrganizationEvent(
  event: ServerEvent,
): ServerEventPayload<ServerEvent["type"]> {
  return "payload" in event.data ? event.data.payload : event.data;
}

export class RealtimeEventListeners<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<Listener<never>>>();

  add<Event extends keyof Events>(
    event: Event,
    listener: Listener<Events[Event]>,
  ): void {
    const listeners = this.listeners.get(event) ?? new Set();
    listeners.add(listener);
    this.listeners.set(event, listeners);
  }

  delete<Event extends keyof Events>(
    event: Event,
    listener: Listener<Events[Event]>,
  ): void {
    this.listeners.get(event)?.delete(listener);
  }

  has(event: keyof Events): boolean {
    return (this.listeners.get(event)?.size ?? 0) > 0;
  }

  clear(): void {
    this.listeners.clear();
  }

  emit<Event extends keyof Events>(event: Event, payload: Events[Event]): void {
    const emitToListener = (listener: Listener<never>) =>
      Reflect.apply(listener, undefined, [payload]);

    notifyListeners(
      this.listeners.get(event) ?? [],
      emitToListener,
      `event ${String(event)}`,
    );
  }
}
