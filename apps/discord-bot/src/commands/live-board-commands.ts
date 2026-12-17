import { PermissionFlagsBits } from "discord.js";
import { Effect } from "effect";
import {
  LIVE_BOARD_REFRESH_PREFIX,
  type LiveBoardKind,
  type LiveBoards,
} from "#src/bot/live-boards.service";
import { guildCommand } from "./command-builders.js";
import { COMMAND_TEXT } from "./command-messages.js";
import { memberSession } from "./lootlog-client.js";
import type { ComponentHandler, SlashCommand } from "./slash-command.js";

const BOARD_KINDS: ReadonlyArray<{
  readonly name: string;
  readonly value: LiveBoardKind;
}> = [
  { name: "Timery", value: "timers" },
  { name: "Rezerwacje", value: "reservations" },
  { name: "Event (obstawka map)", value: "event" },
];

const hasManagePermission = (permissions: bigint) =>
  (permissions & PermissionFlagsBits.ManageChannels) ===
    PermissionFlagsBits.ManageChannels ||
  (permissions & PermissionFlagsBits.Administrator) ===
    PermissionFlagsBits.Administrator;

export const createLiveBoardCommand = (
  boards: LiveBoards | undefined,
): SlashCommand => ({
  definition: guildCommand("tablica", COMMAND_TEXT.boards.description)
    .addSubcommand((sub) =>
      sub
        .setName("ustaw")
        .setDescription(COMMAND_TEXT.boards.setDescription)
        .addStringOption((opt) =>
          opt
            .setName("rodzaj")
            .setDescription(COMMAND_TEXT.boards.kindOption)
            .setRequired(true)
            .addChoices(...BOARD_KINDS),
        )
        .addStringOption((opt) =>
          opt.setName("swiat").setDescription(COMMAND_TEXT.boards.worldOption),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName("usun")
        .setDescription(COMMAND_TEXT.boards.removeDescription)
        .addStringOption((opt) =>
          opt
            .setName("rodzaj")
            .setDescription(COMMAND_TEXT.boards.kindOption)
            .setRequired(true)
            .addChoices(...BOARD_KINDS),
        ),
    )
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      if (!hasManagePermission(invocation.appPermissions)) {
        return {
          content: COMMAND_TEXT.boards.missingPermission,
          ephemeral: true,
        };
      }

      const rawKind = invocation.options.string("rodzaj");

      const kind: LiveBoardKind =
        BOARD_KINDS.find((item) => item.value === rawKind)?.value ?? "timers";

      const channelId = invocation.channelId ?? "";

      if (!boards || !channelId) {
        return {
          content: "⚠️ Tablice na żywo są chwilowo niedostępne.",
          ephemeral: true,
        };
      }

      if (invocation.options.subcommand === "usun") {
        const removed = boards.remove(channelId, kind);

        return {
          content: removed
            ? COMMAND_TEXT.boards.removed
            : COMMAND_TEXT.boards.notFound,
          ephemeral: true,
        };
      }

      yield* memberSession(invocation);

      const world = invocation.options.string("swiat") ?? undefined;

      const rendered = yield* boards
        .renderBoard({
          guildId: invocation.guildId,
          channelId,
          messageId: "",
          kind,
          world,
          ownerDiscordId: invocation.discordId,
          updatedAtMs: Date.now(),
        })
        .pipe(Effect.catchCause(() => Effect.succeed(null)));

      if (!rendered) {
        return {
          content: "⚠️ Nie udało się wygenerować tablicy na żywo.",
          ephemeral: true,
        };
      }

      return {
        embeds: rendered.embeds,
        components: rendered.components,
        ephemeral: false,
      };
    }),
});

export const createLiveBoardRefreshHandler = (
  boards: LiveBoards | undefined,
): ComponentHandler => ({
  prefix: LIVE_BOARD_REFRESH_PREFIX,
  run: (invocation) =>
    Effect.gen(function* () {
      const [, , , rawKind, rawWorld] = invocation.customId.split(":");

      const kind: LiveBoardKind =
        BOARD_KINDS.find((item) => item.value === rawKind)?.value ?? "timers";

      if (!boards) {
        return {
          content: "⚠️ Tablice na żywo są chwilowo niedostępne.",
          ephemeral: true,
        };
      }

      const rendered = yield* boards
        .renderBoard({
          guildId: invocation.guildId,
          channelId: invocation.channelId,
          messageId: "",
          kind,
          world: rawWorld || undefined,
          ownerDiscordId: invocation.discordId,
          updatedAtMs: Date.now(),
        })
        .pipe(Effect.catchCause(() => Effect.succeed(null)));

      if (!rendered) {
        return {
          content: "⚠️ Nie udało się odświeżyć tablicy.",
          ephemeral: true,
        };
      }

      return {
        embeds: rendered.embeds,
        components: rendered.components,
        updateOriginal: true,
      };
    }),
});
