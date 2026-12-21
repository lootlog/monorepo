import { isObjectRecord } from "@lootlog/schema/records";
import { Option, Schema } from "effect";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { storageKey } from "@/lib/storage-key";
import { useSession } from "@/hooks/auth/use-session";
import { useGameStore } from "@/store/game.store";

const id = Schema.NonEmptyString.check(Schema.isMaxLength(160));

const preferences = Schema.Struct({
  subscriptions: Schema.Array(
    Schema.Struct({ guildId: id, eventId: id, heroId: id, world: id }),
  ).check(Schema.isMaxLength(4)),
  routes: Schema.optionalKey(
    Schema.Record(
      Schema.String,
      Schema.Struct({
        maps: Schema.Array(Schema.Int),
        points: Schema.Record(Schema.String, Schema.Array(Schema.Int)),
      }),
    ),
  ),
  editRoute: Schema.optionalKey(Schema.Boolean),
  alerts: Schema.Boolean,
  notifications: Schema.optionalKey(
    Schema.Record(Schema.String, Schema.Literals(["muted", "guard", "all"])),
  ),
  showNames: Schema.Boolean,
  showCount: Schema.Boolean,
  showTime: Schema.Boolean,
  showSpots: Schema.Boolean,
  showProgress: Schema.Boolean,
  minimap: Schema.Boolean,
  inWorld: Schema.Boolean,
});

type Preferences = typeof preferences.Type;

const defaults: Preferences = {
  subscriptions: [],
  alerts: false,
  showNames: true,
  showCount: true,
  showTime: true,
  showSpots: true,
  showProgress: true,
  minimap: false,
  inWorld: false,
};

const decode = Schema.decodeUnknownOption(
  Schema.Struct({ settings: Schema.Record(Schema.String, preferences) }),
);

const usePreferences = create<{ settings: Record<string, Preferences> }>()(
  persist(() => ({ settings: {} }), {
    name: storageKey("ll:event-displays:v1"),
    storage: createJSONStorage(() => localStorage),
    version: 1,
    migrate: (state) => {
      if (isObjectRecord(state) && isObjectRecord(state.settings)) {
        for (const preference of Object.values(state.settings)) {
          if (!isObjectRecord(preference)) continue;
          preference.subscriptions = preference.pins;
          delete preference.pins;
        }
      }

      return Option.getOrElse(decode(state), () => ({ settings: {} }));
    },
    merge: (state, current) => Option.getOrElse(decode(state), () => current),
  }),
);

export function useEventPreferences() {
  const { data: session } = useSession();
  const world = useGameStore((state) => state.game?.world);
  const user = session?.user.id;
  const scope = JSON.stringify([user, world]);
  const values = usePreferences((state) => state.settings[scope] ?? defaults);

  const update = (patch: Partial<Preferences>) => {
    if (!user || !world) return;
    usePreferences.setState(({ settings }) => ({
      settings: {
        ...settings,
        [scope]: { ...(settings[scope] ?? defaults), ...patch },
      },
    }));
  };

  return { values, update };
}

export function useEventRoute(
  guildId: string,
  heroId: string,
  eventId?: string,
) {
  const { values, update } = useEventPreferences();
  const key = JSON.stringify([guildId, eventId, heroId]);
  const routes = values.routes ?? {};
  const selected = routes[key];
  const maps = selected?.maps ?? [];
  const points = selected?.points ?? {};

  const saveMaps = (order: number[]) =>
    update({ routes: { ...routes, [key]: { maps: order, points } } });

  const savePoints = (mapId: number, order: number[]) =>
    update({
      routes: {
        ...routes,
        [key]: { maps, points: { ...points, [mapId]: order } },
      },
    });

  return { maps, points, saveMaps, savePoints };
}

export function alertMode(
  values: Preferences,
  targetRef: Pick<Preferences["subscriptions"][number], "heroId" | "guildId">,
) {
  const rules = values.notifications;

  return (
    rules?.[targetRef.guildId + ":" + targetRef.heroId] ??
    rules?.[targetRef.guildId] ??
    (values.alerts ? "guard" : "muted")
  );
}
