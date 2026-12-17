import {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  escapeMarkdown,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import { Effect } from "effect";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand, visibilityOption } from "./command-builders.js";
import { COMMAND_TEXT } from "./command-messages.js";
import {
  memberSession,
  type CommandFailure,
  type MemberSession,
} from "./lootlog-client.js";
import {
  discordTime,
  linkButtons,
  lootlogEmbed,
  type CommandReply,
  type ComponentHandler,
  type SlashCommand,
} from "./slash-command.js";

const ABYSS_CHAR_SELECT_PREFIX = "ll:abyss:char";

const formatDelta = (delta: number) => (delta > 0 ? `+${delta}` : `${delta}`);

const buildAbyssReply = (
  session: MemberSession,
  webAppUrl: string,
  characterId?: string,
  world?: string,
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const summary = yield* session.api.getUserAbyssSummary({
      characterId,
      world,
    });

    const latestSeason = summary.seasons[0];

    const selectedChar = summary.characters.find(
      (c) => c.id === summary.selectedCharacterId,
    );

    if (!latestSeason) {
      return {
        embeds: [
          lootlogEmbed(COMMAND_TEXT.pvp.abyssTitle).setDescription(
            COMMAND_TEXT.pvp.abyssEmpty,
          ),
        ],
        components: linkButtons({
          label: COMMAND_TEXT.buttons.openLootlog,
          url: new URL("/@me/battle-panel", webAppUrl).toString(),
        }),
      };
    }

    const embed = lootlogEmbed(
      selectedChar
        ? `${COMMAND_TEXT.pvp.abyssTitle} · ${selectedChar.name} (${selectedChar.world})`
        : COMMAND_TEXT.pvp.abyssTitle,
    )
      .addFields(
        {
          name: COMMAND_TEXT.pvp.latestRating,
          value:
            summary.latestRating !== null
              ? `**${summary.latestRating}**${summary.latestBattleAt ? ` (${discordTime(summary.latestBattleAt)})` : ""}`
              : "—",
          inline: true,
        },
        {
          name: COMMAND_TEXT.pvp.peakRating,
          value:
            latestSeason.peakRating !== null
              ? `**${latestSeason.peakRating}**`
              : "—",
          inline: true,
        },
        {
          name: COMMAND_TEXT.pvp.seasonDelta,
          value: `**${formatDelta(latestSeason.totalRatingDelta)}**`,
          inline: true,
        },
        {
          name: COMMAND_TEXT.pvp.record,
          value: `**${latestSeason.wins}W / ${latestSeason.losses}L** (${latestSeason.winRate}% · ${latestSeason.totalBattles} walk)`,
          inline: false,
        },
      )
      .setFooter({
        text: `Sezon: ${new Date(latestSeason.startedAt).toLocaleDateString("pl-PL")} – ${new Date(latestSeason.endedAt).toLocaleDateString("pl-PL")}`,
      });

    const components: ActionRowBuilder<MessageActionRowComponentBuilder>[] = [];

    if (summary.characters.length > 1) {
      components.push(
        new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(ABYSS_CHAR_SELECT_PREFIX)
            .setPlaceholder("Zmień postać…")
            .addOptions(
              summary.characters.slice(0, 25).map((char) => ({
                label: `${char.name} (${char.world})`,
                value: char.id,
                default: char.id === summary.selectedCharacterId,
              })),
            ),
        ),
      );
    }

    components.push(
      ...linkButtons({
        label: COMMAND_TEXT.buttons.openLootlog,
        url: new URL("/@me/battle-panel", webAppUrl).toString(),
      }),
    );

    return { embeds: [embed], components };
  });

export const abyssCommand: SlashCommand = {
  definition: guildCommand("otchlan", COMMAND_TEXT.pvp.abyssDescription)
    .addStringOption((opt) =>
      opt.setName("swiat").setDescription(COMMAND_TEXT.pvp.worldOption),
    )
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const world = invocation.options.string("swiat") ?? undefined;

      return yield* buildAbyssReply(session, webAppUrl, undefined, world);
    }),
};

export const abyssCharacterComponentHandler: ComponentHandler = {
  prefix: ABYSS_CHAR_SELECT_PREFIX,
  deferMode: "update",
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const characterId = invocation.values[0];
      const reply = yield* buildAbyssReply(session, webAppUrl, characterId);

      return { ...reply, updateOriginal: true };
    }),
};

export const battlesCommand: SlashCommand = {
  definition: guildCommand("walki", COMMAND_TEXT.pvp.battlesDescription)
    .addStringOption((opt) =>
      opt.setName("swiat").setDescription(COMMAND_TEXT.pvp.worldOption),
    )
    .addBooleanOption((opt) =>
      opt
        .setName("otchlan")
        .setDescription(COMMAND_TEXT.pvp.matchmakingOnlyOption),
    )
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const world = invocation.options.string("swiat") ?? undefined;
      const matchmaking = invocation.options.boolean("otchlan") ?? undefined;

      const { battles } = yield* session.api.getUserRecentBattles({
        world,
        matchmaking,
        size: 10,
      });

      const lines = battles.map((battle) => {
        const icon = battle.unfinished ? "⚪" : battle.won ? "🟢" : "🔴";

        const opponents =
          battle.opponents
            .slice(0, 3)
            .map((name) => escapeMarkdown(name))
            .join(", ") || "—";

        const ratingPart =
          battle.rating !== null
            ? ` · 🏅 ${battle.rating}${battle.ratingDelta !== null ? ` (${formatDelta(battle.ratingDelta)})` : ""}`
            : "";

        const linkPart = battle.public
          ? ` · [link](${new URL(`/battles/${battle.id}`, webAppUrl).toString()})`
          : "";

        return `${icon} **vs ${opponents}** · ${escapeMarkdown(battle.world)} · ${discordTime(battle.createdAt)}${ratingPart}${linkPart}`;
      });

      return {
        embeds: [
          lootlogEmbed(COMMAND_TEXT.pvp.battlesTitle).setDescription(
            lines.length === 0
              ? COMMAND_TEXT.pvp.battlesEmpty
              : lines.join("\n"),
          ),
        ],
        components: linkButtons({
          label: COMMAND_TEXT.buttons.openLootlog,
          url: new URL("/@me/battle-panel", webAppUrl).toString(),
        }),
      };
    }),
};

export const opponentCommand: SlashCommand = {
  definition: guildCommand("przeciwnik", COMMAND_TEXT.pvp.opponentDescription)
    .addStringOption((opt) =>
      opt
        .setName("nick")
        .setDescription(COMMAND_TEXT.pvp.opponentOption)
        .setRequired(true),
    )
    .addStringOption((opt) =>
      opt.setName("swiat").setDescription(COMMAND_TEXT.pvp.worldOption),
    )
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const search = invocation.options.string("nick")?.trim() ?? "";
      const world = invocation.options.string("swiat") ?? undefined;

      const { records } = yield* session.api.getUserOpponentRecords({
        search,
        world,
        size: 10,
      });

      const lines = records.map((record) => {
        const delta =
          record.totalRatingDelta !== null
            ? ` · Δ ${formatDelta(record.totalRatingDelta)}`
            : "";

        return `**${escapeMarkdown(record.opponentName)}** (${record.opponentLvl} ${record.opponentProf}) — **${record.wins}W / ${record.losses}L** (${record.winRate}%)${delta} · ost. ${discordTime(record.lastBattleDate)}`;
      });

      return {
        embeds: [
          lootlogEmbed(COMMAND_TEXT.pvp.opponentTitle(search)).setDescription(
            lines.length === 0
              ? COMMAND_TEXT.pvp.opponentEmpty
              : lines.join("\n"),
          ),
        ],
        components: linkButtons({
          label: COMMAND_TEXT.buttons.openLootlog,
          url: new URL("/@me/battle-panel", webAppUrl).toString(),
        }),
      };
    }),
};
