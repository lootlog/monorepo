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
  alerts: Schema.Boolean,
  notifications: Schema.optionalKey(
    Schema.Record(Schema.String, Schema.Literals(["muted", "guard", "all"])),
  ),
  showNames: Schema.Boolean,
  showCount: Schema.Boolean,
  showTime: Schema.Boolean,
});

type Preferences = typeof preferences.Type;

const defaults: Preferences = {
  subscriptions: [],
  alerts: false,
  showNames: true,
  showCount: true,
  showTime: true,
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
