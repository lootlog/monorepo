import { GameVersionSchema } from "@lootlog/schema/game-version";
import { WRAPPED_TITLES } from "@lootlog/domain/wrapped";
import {
  Count,
  DateTimeString,
  FiniteNumber,
} from "@lootlog/schema/http-scalars";
import { NpcTypeSchema } from "@lootlog/schema/npc-type";
import {
  WrappedOnline,
  WrappedPvp,
  WrappedStyle,
} from "@lootlog/schema/wrapped";
import * as Schema from "effect/Schema";

const FIRST_WRAPPED_YEAR = 2026;

const LocalDate = Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/));

const NullableString = Schema.NullOr(Schema.String);

export type UserWrappedPath = typeof UserWrappedPath.Type;

export const UserWrappedPath = Schema.Struct({
  year: FiniteNumber.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(FIRST_WRAPPED_YEAR),
    Schema.isLessThanOrEqualTo(9999),
  ),
});

const LegendDrop = Schema.Struct({
  itemName: Schema.String,
  itemIcon: Schema.String,
  npcName: NullableString,
  world: Schema.String,
  droppedAt: DateTimeString,
});

const rarestLegendFields = {
  itemName: Schema.String,
  itemIcon: Schema.String,
  npcName: NullableString,
  npcIcon: NullableString,
  npcType: Schema.NullOr(NpcTypeSchema),
  world: Schema.String,
  location: Schema.String,
  droppedAt: DateTimeString,
  partySize: Count,
  lootlogDrops: Count,
};

const UserRarestLegend = Schema.Struct({
  ...rarestLegendFields,
  character: NullableString,
});

const GuildRarestLegend = Schema.Struct({
  ...rarestLegendFields,
  ownerName: NullableString,
});

const organizationLegendRankFields = { members: Count, place: Count };

const WrappedLoots = Schema.Struct({
  total: Count,
  unique: Count,
  heroic: Count,
  legends: Count,
  bestDay: Schema.NullOr(
    Schema.Struct({ date: LocalDate, legends: Count, heroic: Count }),
  ),
  bestMonth: Schema.NullOr(
    Schema.Struct({ month: Count, legends: Count, heroic: Count }),
  ),
  luckyWeekday: Schema.NullOr(
    Schema.Struct({ weekday: Count, legends: Count }),
  ),
  luckyHour: Schema.NullOr(Schema.Struct({ hour: Count, legends: Count })),
  firstLegend: Schema.NullOr(LegendDrop),
  lastLegend: Schema.NullOr(LegendDrop),
  richestFight: Schema.NullOr(
    Schema.Struct({
      legends: Count,
      npcName: NullableString,
      npcIcon: NullableString,
      droppedAt: DateTimeString,
    }),
  ),
  longestDrought: Schema.NullOr(
    Schema.Struct({ days: Count, from: LocalDate, to: LocalDate }),
  ),
  luckyNpc: Schema.NullOr(
    Schema.Struct({
      name: Schema.String,
      icon: NullableString,
      world: Schema.String,
      legends: Count,
    }),
  ),
  luckyMap: Schema.NullOr(
    Schema.Struct({ name: Schema.String, legends: Count }),
  ),
  legendsCaught: Count,
  legendsToOthers: Count,
  topTaker: Schema.NullOr(
    Schema.Struct({ name: Schema.String, legends: Count }),
  ),
  rarestLegends: Schema.Array(UserRarestLegend),
  legendRank: Schema.NullOr(Schema.Struct({ players: Count, ahead: Count })),
  lootlogLegends: Count,
  organizationLegendRank: Schema.NullOr(
    Schema.Struct({
      organization: Schema.String,
      ...organizationLegendRankFields,
      legends: Count,
      leaders: Schema.Array(
        Schema.Struct({ name: Schema.String, legends: Count }),
      ),
    }),
  ),
});

const rosterCharacterFields = {
  name: Schema.String,
  icon: NullableString,
  world: Schema.String,
  loots: Count,
};

const WrappedRoster = Schema.Struct({
  characterCount: Count,
  characters: Schema.Array(
    Schema.Struct({ ...rosterCharacterFields, legendsCaught: Count }),
  ),
  forgotten: Schema.NullOr(Schema.Struct(rosterCharacterFields)),
  worlds: Schema.Array(
    Schema.Struct({ world: Schema.String, loots: Count, legends: Count }),
  ),
});

const WrappedKills = Schema.Struct({
  trackedSince: Schema.NullOr(DateTimeString),
  total: Count,
  byType: Schema.Array(Schema.Struct({ type: NpcTypeSchema, kills: Count })),
  distinctNpcs: Count,
  months: Schema.Array(Schema.Struct({ month: Count, kills: Count })),
  recordDay: Schema.NullOr(Schema.Struct({ date: LocalDate, kills: Count })),
  recordHour: Schema.NullOr(
    Schema.Struct({ start: DateTimeString, kills: Count }),
  ),
  longestMarathonHours: Count,
  longestDayStreak: Count,
  unluckiestNpc: Schema.NullOr(
    Schema.Struct({
      name: Schema.String,
      icon: NullableString,
      world: Schema.String,
      kills: Count,
      lootlogLegends: Count,
    }),
  ),
  topNpcs: Schema.Array(
    Schema.Struct({
      world: Schema.String,
      name: Schema.String,
      type: NpcTypeSchema,
      icon: NullableString,
      kills: Count,
    }),
  ),
  characters: Schema.Array(
    Schema.Struct({
      world: Schema.String,
      characterId: Schema.String,
      name: NullableString,
      icon: NullableString,
      kills: Count,
    }),
  ),
});

const Teammate = Schema.Struct({
  name: Schema.String,
  profession: NullableString,
  icon: NullableString,
  loots: Count,
  legends: Count,
});

const WrappedPeople = Schema.Struct({
  distinct: Count,
  crew: Schema.Array(Teammate),
  bestDuo: Schema.NullOr(Teammate),
});

const WrappedCharacter = Schema.Struct({
  name: Schema.String,
  icon: NullableString,
  world: Schema.String,
});

export type UserWrappedPayload = typeof UserWrappedPayload.Type;

export const UserWrappedPayload = Schema.Struct({
  year: Count,
  character: Schema.NullOr(WrappedCharacter),
  loots: WrappedLoots,
  roster: WrappedRoster,
  kills: WrappedKills,
  people: WrappedPeople,
  pvp: Schema.NullOr(WrappedPvp),
  online: Schema.NullOr(WrappedOnline),
});

export const WrappedStoredStyle = Schema.NullOr(WrappedStyle);

export type WrappedTitle = typeof WrappedTitle.Type;

export const WrappedTitle = Schema.Literals(WRAPPED_TITLES);

const WrappedShare = Schema.Struct({
  style: WrappedStoredStyle,
  shareToken: NullableString,
});

export type UserWrappedResponse = typeof UserWrappedResponse.Type;

export const UserWrappedResponse = Schema.Struct({
  ...UserWrappedPayload.fields,
  ...WrappedShare.fields,
  title: WrappedTitle,
  titleShownInGame: Schema.Boolean,
  computedAt: DateTimeString,
}).annotate({ identifier: "UserWrappedResponseDto_Output" });

export type UserWrappedShareRequest = typeof UserWrappedShareRequest.Type;

export const UserWrappedShareRequest = Schema.Struct({
  style: WrappedStyle,
}).annotate({ identifier: "UserWrappedShareRequestDto" });

export type UserWrappedShareResponse = typeof UserWrappedShareResponse.Type;

export const UserWrappedShareResponse = WrappedShare.annotate({
  identifier: "UserWrappedShareResponseDto_Output",
});

export const UserWrappedGameTitleRequest = Schema.Struct({
  shown: Schema.Boolean,
}).annotate({ identifier: "UserWrappedGameTitleRequestDto" });

export type UserWrappedGameTitleResponse =
  typeof UserWrappedGameTitleResponse.Type;

export const UserWrappedGameTitleResponse = Schema.Struct({
  titleShownInGame: Schema.Boolean,
}).annotate({ identifier: "UserWrappedGameTitleResponseDto_Output" });

export type UserWrappedTitleResponse = typeof UserWrappedTitleResponse.Type;

export const UserWrappedTitleResponse = Schema.Struct({
  title: Schema.NullOr(WrappedTitle),
}).annotate({ identifier: "UserWrappedTitleResponseDto_Output" });

export type WrappedTitlesResponse = typeof WrappedTitlesResponse.Type;

export const WrappedTitlesResponse = Schema.Struct({
  titles: Schema.Array(
    Schema.Struct({
      gameVersion: GameVersionSchema,
      gameAccountId: Schema.String,
      title: WrappedTitle,
    }),
  ),
}).annotate({ identifier: "WrappedTitlesResponseDto_Output" });

export type PublicWrappedPath = typeof PublicWrappedPath.Type;

export const PublicWrappedPath = Schema.Struct({
  token: Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{16,64}$/)),
});

export type PublicWrappedResponse = typeof PublicWrappedResponse.Type;

export const PublicWrappedResponse = Schema.Struct({
  ...UserWrappedPayload.fields,
  loots: Schema.Struct({
    ...WrappedLoots.fields,
    topTaker: Schema.NullOr(Schema.Struct({ legends: Count })),
    organizationLegendRank: Schema.NullOr(
      Schema.Struct(organizationLegendRankFields),
    ),
  }),
  kills: Schema.Struct({
    ...WrappedKills.fields,
    characters: Schema.Array(
      Schema.Struct({
        world: Schema.String,
        name: NullableString,
        icon: NullableString,
        kills: Count,
      }),
    ),
  }),
  pvp: Schema.NullOr(
    Schema.Struct({
      ...WrappedPvp.fields,
      nemesis: Schema.NullOr(Schema.Struct({ losses: Count })),
      favouriteVictim: Schema.NullOr(Schema.Struct({ wins: Count })),
      giantSlain: Schema.NullOr(Schema.Struct({ levelGap: Count })),
    }).annotate({ identifier: "PublicWrappedPvpDto" }),
  ),
  title: WrappedTitle,
  style: WrappedStoredStyle,
}).annotate({ identifier: "PublicWrappedResponseDto_Output" });

export type GuildWrappedPath = typeof GuildWrappedPath.Type;

export const GuildWrappedPath = Schema.Struct({
  guildId: Schema.String,
  year: UserWrappedPath.fields.year,
});

const Named = Schema.Struct({ name: Schema.String });

export type GuildWrappedPayload = typeof GuildWrappedPayload.Type;

export const GuildWrappedPayload = Schema.Struct({
  year: Count,
  loots: Schema.Struct({
    total: Count,
    unique: Count,
    heroic: Count,
    legends: Count,
    bestDay: WrappedLoots.fields.bestDay,
    bestMonth: WrappedLoots.fields.bestMonth,
    firstLegend: WrappedLoots.fields.firstLegend,
    luckyNpc: WrappedLoots.fields.luckyNpc,
    luckyMap: WrappedLoots.fields.luckyMap,
    rarestLegends: Schema.Array(GuildRarestLegend),
  }),
  kills: Schema.Struct({
    trackedSince: Schema.NullOr(DateTimeString),
    total: Count,
    byType: WrappedKills.fields.byType,
    months: WrappedKills.fields.months,
    recordDay: WrappedKills.fields.recordDay,
  }),
  awards: Schema.Struct({
    luckiest: Schema.NullOr(Schema.Struct({ ...Named.fields, legends: Count })),
    unluckiest: Schema.NullOr(
      Schema.Struct({ ...Named.fields, missed: Count, caught: Count }),
    ),
    hardestWorker: Schema.NullOr(
      Schema.Struct({ ...Named.fields, kills: Count }),
    ),
    nightOwl: Schema.NullOr(Schema.Struct({ ...Named.fields, kills: Count })),
    socialite: Schema.NullOr(
      Schema.Struct({ ...Named.fields, teammates: Count }),
    ),
    bestDuo: Schema.NullOr(
      Schema.Struct({ names: Schema.Array(Schema.String), legends: Count }),
    ),
  }),
  standing: Schema.NullOr(
    Schema.Struct({ percentile: Count, organizations: Count }),
  ),
});

export type GuildWrappedResponse = typeof GuildWrappedResponse.Type;

export const GuildWrappedResponse = Schema.Struct({
  ...GuildWrappedPayload.fields,
  computedAt: DateTimeString,
}).annotate({ identifier: "GuildWrappedResponseDto_Output" });
