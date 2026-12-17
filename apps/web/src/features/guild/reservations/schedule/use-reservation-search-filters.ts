import { Schema } from "effect";
import { useSession } from "@/hooks/auth/use-session";
import { useState } from "react";
import type { ReservationPeriod } from "./find-nearest-free-reservation-range";

export const periods: ReservationPeriod[] = [
  "any",
  "morning",
  "afternoon",
  "evening",
  "night",
];

export const week = [1, 2, 3, 4, 5, 6, 7] as const;

const filtersSchema = Schema.fromJsonString(
  Schema.Struct({
    weekdays: Schema.mutable(
      Schema.Array(
        Schema.Int.check(
          Schema.isBetween({ minimum: 1, maximum: week.length }),
        ),
      ),
    ).check(Schema.isMaxLength(week.length - 1), Schema.isUnique()),
    period: Schema.Literals(periods),
    durationMinutes: Schema.Int.check(Schema.isGreaterThan(0)),
  }),
);

type Filters = typeof filtersSchema.Type;

const decodeFilters = Schema.decodeUnknownSync(filtersSchema);

const defaults: Filters = { weekdays: [], period: "any", durationMinutes: 120 };

function readFilters(key: string) {
  try {
    const stored = localStorage.getItem(key);

    return stored ? decodeFilters(stored) : defaults;
  } catch {
    return defaults;
  }
}

export function useReservationSearchStorageKey(
  organizationId: string | undefined,
) {
  const { data: session } = useSession();

  return session && organizationId
    ? `lootlog:user:${session.user.id}:guild:${organizationId}:reservation-search`
    : undefined;
}

export function useReservationSearchFilters(storageKey: string | undefined) {
  const [filters, setFilters] = useState<Filters>(() =>
    storageKey ? readFilters(storageKey) : defaults,
  );

  const update = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));

    if (!storageKey) return;

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ ...readFilters(storageKey), ...patch }),
      );
    } catch {}
  };

  const reset = () => {
    setFilters(defaults);

    if (!storageKey) return;

    try {
      localStorage.removeItem(storageKey);
    } catch {}
  };

  return { filters, update, reset };
}
