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
  { name: COMMAND_TEXT.boards.kindTimers, value: "timers" },
  { name: COMMAND_TEXT.boards.kindReservations, value: "reservations" },
  { name: COMMAND_TEXT.boards.kindEvent, value: "event" },
];

const hasMemberManagePermission = (permissions?: bigint) =>
  permissions !== undefined &&
  ((permissions & PermissionFlagsBits.ManageChannels) ===
    PermissionFlagsBits.ManageChannels ||
    (permissions & PermissionFlagsBits.Administrator) ===
      PermissionFlagsBits.Administrator);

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
      if (!hasMemberManagePermission(invocation.memberPermissions)) {
        return {
          content: COMMAND_TEXT.boards.missingPermission,
          ephemeral: true,
        };
      }

      const rawKind = invocation.options.string("rodzaj");

      const selectedKind =
        BOARD_KINDS.find((item) => item.value === rawKind) ?? BOARD_KINDS[0];

      const kind: LiveBoardKind = selectedKind?.value ?? "timers";
      const channelId = invocation.channelId ?? "";

      if (!boards || !channelId) {
        return {
          content: COMMAND_TEXT.boards.unavailable,
          ephemeral: true,
        };
      }

      if (invocation.options.subcommand === "usun") {
        const removed = yield* boards.removeBoard(
          invocation.guildId,
          channelId,
          kind,
        );

        return {
          content: removed
            ? COMMAND_TEXT.boards.removed
            : COMMAND_TEXT.boards.notFound,
          ephemeral: true,
        };
      }

      yield* memberSession(invocation);

      const world = invocation.options.string("swiat") ?? undefined;

      const published = yield* boards.publishBoard({
        guildId: invocation.guildId,
        channelId,
        kind,
        world,
        ownerDiscordId: invocation.discordId,
      });

      if (!published) {
        return {
          content: COMMAND_TEXT.boards.renderFailed,
          ephemeral: true,
        };
      }

      return {
        content: COMMAND_TEXT.boards.created(selectedKind?.name ?? kind),
        ephemeral: true,
      };
    }),
});

export const createLiveBoardRefreshHandler = (
  boards: LiveBoards | undefined,
): ComponentHandler => ({
  prefix: LIVE_BOARD_REFRESH_PREFIX,
  deferMode: "update",
  allowNonOwnerUpdate: true,
  run: (invocation) =>
    Effect.gen(function* () {
      const [, , , rawKind] = invocation.customId.split(":");

      const kind: LiveBoardKind =
        BOARD_KINDS.find((item) => item.value === rawKind)?.value ?? "timers";

      if (!boards) {
        return {
          content: COMMAND_TEXT.boards.unavailable,
          ephemeral: true,
        };
      }

      const record = boards.getBoard(invocation.channelId, kind);

      if (!record) {
        return {
          content: COMMAND_TEXT.boards.notFound,
          ephemeral: true,
        };
      }

      const rendered = yield* boards
        .renderBoard(record)
        .pipe(Effect.catchCause(() => Effect.succeed(null)));

      if (!rendered) {
        return {
          content: COMMAND_TEXT.boards.refreshFailed,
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
