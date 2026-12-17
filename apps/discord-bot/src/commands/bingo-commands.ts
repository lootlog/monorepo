import {
  bingoCoordKey,
  indexBingoTilesByCoord,
  isBingoTileLockedForMember,
} from "@lootlog/domain/bingo";
import type { RpcBingoBoardSummary } from "@lootlog/rpc/api";
import type { BingoBoardMode } from "@lootlog/schema/bingo";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  StringSelectMenuBuilder,
  escapeMarkdown,
  type MessageActionRowComponentBuilder,
  type SlashCommandSubcommandBuilder,
} from "discord.js";
import { Effect } from "effect";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand, visibilityOption } from "./command-builders.js";
import { COMMAND_TEXT } from "./command-messages.js";
import { LootlogClient, memberSession } from "./lootlog-client.js";
import {
  choice,
  lootlogEmbed,
  MAX_AUTOCOMPLETE_CHOICES,
  npcTypeColor,
  openInLootlog,
  rankedLines,
  type CommandInvocation,
  type ComponentHandler,
  type SlashCommand,
} from "./slash-command.js";

const BINGO_OPTION = "bingo";

const BINGO_TILE_SELECT_PREFIX = "ll:bg:tile";

const BINGO_IMAGE_NAME = "clan-bingo.png";

const BINGO_COLOR = npcTypeColor("EVENT_HERO");

const RANKING_LIMIT = 15;

type BingoSummary = typeof RpcBingoBoardSummary.Type;

const selectBoard = (
  boards: ReadonlyArray<BingoSummary>,
  chosenId: string | null,
) => {
  if (chosenId !== null) return boards.find((board) => board.id === chosenId);

  return boards.find((board) => board.status === "ACTIVE") ?? boards[0];
};

const addBingoOptions = (subcommand: SlashCommandSubcommandBuilder) =>
  subcommand
    .addStringOption((option) =>
      option
        .setName(BINGO_OPTION)
        .setDescription(COMMAND_TEXT.bingo.boardOption)
        .setAutocomplete(true),
    )
    .addBooleanOption(visibilityOption);

const renderEmojiGrid = (
  tiles: ReadonlyArray<{
    readonly row: number;
    readonly col: number;
    readonly lockedByMemberId: number | null;
    readonly viewerProgress: {
      readonly currentCount: number;
      readonly completedAt: string | null;
    } | null;
  }>,
  board: { readonly mode: BingoBoardMode; readonly size: number },
  viewerMemberId: number,
) => {
  const byCoord = indexBingoTilesByCoord(tiles);

  return Array.from({ length: board.size }, (_, row) =>
    Array.from({ length: board.size }, (_, col) => {
      const tile = byCoord.get(bingoCoordKey({ row, col }));

      if (!tile) return "⬜";

      if (isBingoTileLockedForMember(board.mode, tile, viewerMemberId))
        return "🔒";

      if (tile.viewerProgress?.completedAt) return "🟩";

      if ((tile.viewerProgress?.currentCount ?? 0) > 0) return "🟨";

      return "⬛";
    }).join(""),
  ).join("\n");
};

const runBingoCommand = (invocation: CommandInvocation) =>
  Effect.gen(function* () {
    const { webAppUrl } = yield* BotConfig;
    const session = yield* memberSession(invocation);
    const { items: boards } = yield* session.api.listGuildBingoBoards;

    if (boards.length === 0) {
      return { content: COMMAND_TEXT.bingo.empty };
    }

    const selected = selectBoard(
      boards,
      invocation.options.string(BINGO_OPTION),
    );

    if (!selected) {
      return { content: COMMAND_TEXT.bingo.notFound };
    }

    const detail = yield* session.api.getGuildBingoBoard(selected.id);
    const boardPath = `/bingo/${encodeURIComponent(selected.id)}`;

    if (invocation.options.subcommand === "ranking") {
      if (detail.leaderboard.length === 0) {
        return {
          embeds: [
            lootlogEmbed(
              COMMAND_TEXT.bingo.rankingTitle(detail.board.name),
              BINGO_COLOR,
            ).setDescription(COMMAND_TEXT.bingo.rankingEmpty),
          ],
          components: openInLootlog(webAppUrl, invocation.guildId, boardPath),
        };
      }

      const lines = rankedLines(detail.leaderboard, {
        limit: RANKING_LIMIT,
        name: (entry) => escapeMarkdown(entry.member.name),
        detail: (entry) =>
          COMMAND_TEXT.bingo.rankingDetail(
            entry.totalPoints,
            entry.completedTileCount,
            detail.board.size * detail.board.size,
            entry.completedLines.length,
          ),
        isOwn: (entry) => entry.member.id === session.memberId,
        ownDiscordId: invocation.discordId,
      });

      return {
        embeds: [
          lootlogEmbed(
            COMMAND_TEXT.bingo.rankingTitle(detail.board.name),
            BINGO_COLOR,
          ).setDescription(lines.join("\n")),
        ],
        components: openInLootlog(webAppUrl, invocation.guildId, boardPath),
      };
    }

    if (invocation.options.subcommand === "zalicz") {
      const targetDiscordId = invocation.options.user("gracz");
      const tileId = invocation.options.string("pole") ?? "";
      const completed = invocation.options.boolean("zaliczone") ?? true;

      if (!targetDiscordId || !tileId) {
        return {
          content: "⚠️ Wybierz gracza i pole z podpowiedzi.",
          ephemeral: true,
        };
      }

      const client = yield* LootlogClient;

      const target = yield* client.resolveMember(
        invocation.guildId,
        targetDiscordId,
      );

      const updated = yield* session.api.updateBingoTileProgress({
        boardId: selected.id,
        tileId,
        memberId: target.memberId,
        completed,
      });

      const tile = updated.tiles.find((candidate) => candidate.id === tileId);

      return {
        content: COMMAND_TEXT.bingo.completedSuccess(
          `<@${targetDiscordId}>`,
          escapeMarkdown(tile?.title ?? tileId),
        ),
        ephemeral: true,
      };
    }

    const imageBytes = yield* session.api
      .getGuildBingoBoardImage(selected.id)
      .pipe(Effect.catchTag("CommandFailure", () => Effect.succeed(null)));

    const grid = renderEmojiGrid(
      detail.tiles,
      detail.board,
      detail.viewerMemberId,
    );

    const summary = COMMAND_TEXT.bingo.progressSummary(
      detail.board.viewerCompletedTiles,
      detail.board.size * detail.board.size,
      detail.board.viewerCompletedLines,
      detail.board.viewerTotalPoints,
    );

    const embed = lootlogEmbed(
      COMMAND_TEXT.bingo.boardTitle(detail.board.name),
      BINGO_COLOR,
    )
      .setDescription(
        imageBytes
          ? summary
          : `${summary}\n\n${grid}\n\n${COMMAND_TEXT.bingo.legend}`,
      )
      .setFooter({
        text: `${detail.board.world ?? "Wszystkie światy"} · ${detail.board.mode === "LOCKOUT" ? "Lockout" : "Wyścig solo"}`,
      });

    const files = imageBytes
      ? [
          new AttachmentBuilder(Buffer.from(imageBytes), {
            name: BINGO_IMAGE_NAME,
          }),
        ]
      : [];

    if (imageBytes) embed.setImage(`attachment://${BINGO_IMAGE_NAME}`);

    const components: ActionRowBuilder<MessageActionRowComponentBuilder>[] = [];

    if (detail.tiles.length > 0) {
      components.push(
        new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(`${BINGO_TILE_SELECT_PREFIX}:${selected.id}`)
            .setPlaceholder(COMMAND_TEXT.bingo.tilePlaceholder)
            .addOptions(
              detail.tiles.slice(0, 25).map((tile) => ({
                label: `${tile.row + 1},${tile.col + 1} · ${tile.title}`.slice(
                  0,
                  100,
                ),
                description: tile.viewerProgress
                  ? `${tile.viewerProgress.currentCount}/${tile.viewerProgress.targetCount}`
                  : "0/1",
                value: tile.id,
              })),
            ),
        ),
      );
    }

    components.push(...openInLootlog(webAppUrl, invocation.guildId, boardPath));

    return {
      embeds: [embed],
      files,
      components,
    };
  });

export const bingoCommand: SlashCommand = {
  definition: guildCommand("bingo", COMMAND_TEXT.bingo.description)
    .addSubcommand((subcommand) =>
      addBingoOptions(
        subcommand
          .setName("tablica")
          .setDescription(COMMAND_TEXT.bingo.boardDescription),
      ),
    )
    .addSubcommand((subcommand) =>
      addBingoOptions(
        subcommand
          .setName("ranking")
          .setDescription(COMMAND_TEXT.bingo.rankingDescription),
      ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("zalicz")
        .setDescription(COMMAND_TEXT.bingo.completeDescription)
        .addUserOption((opt) =>
          opt
            .setName("gracz")
            .setDescription("Członek Lootloga")
            .setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName("pole")
            .setDescription("Pole na planszy")
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addBooleanOption((opt) =>
          opt
            .setName("zaliczone")
            .setDescription("Zaliczyć (true) czy cofnąć (false)"),
        )
        .addStringOption((opt) =>
          opt
            .setName(BINGO_OPTION)
            .setDescription(COMMAND_TEXT.bingo.boardOption)
            .setAutocomplete(true),
        ),
    )
    .toJSON(),
  run: runBingoCommand,
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const { items: boards } = yield* session.api.listGuildBingoBoards;
      const query = invocation.focused.value.trim().toLowerCase();

      if (invocation.focused.name === "pole") {
        const selected = selectBoard(
          boards,
          invocation.options.string(BINGO_OPTION),
        );

        if (!selected) return [];

        const detail = yield* session.api.getGuildBingoBoard(selected.id);

        return detail.tiles
          .filter((tile) =>
            query.length === 0
              ? true
              : tile.title.toLowerCase().includes(query),
          )
          .slice(0, MAX_AUTOCOMPLETE_CHOICES)
          .map((tile) =>
            choice(`${tile.row + 1},${tile.col + 1} · ${tile.title}`, tile.id),
          );
      }

      return boards
        .filter((board) =>
          query.length === 0 ? true : board.name.toLowerCase().includes(query),
        )
        .slice(0, MAX_AUTOCOMPLETE_CHOICES)
        .map((board) => choice(board.name, board.id));
    }).pipe(Effect.catchTag("CommandFailure", () => Effect.succeed([]))),
};

export const bingoTileComponentHandler: ComponentHandler = {
  prefix: BINGO_TILE_SELECT_PREFIX,
  run: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);

      const boardId = invocation.customId.slice(
        BINGO_TILE_SELECT_PREFIX.length + 1,
      );

      const tileId = invocation.values[0];

      if (!boardId || !tileId) {
        return { content: COMMAND_TEXT.bingo.notFound, ephemeral: true };
      }

      const detail = yield* session.api.getGuildBingoBoard(boardId);
      const tile = detail.tiles.find((candidate) => candidate.id === tileId);

      if (!tile) {
        return { content: COMMAND_TEXT.bingo.notFound, ephemeral: true };
      }

      const isLocked = isBingoTileLockedForMember(
        detail.board.mode,
        tile,
        detail.viewerMemberId,
      );

      const current = tile.viewerProgress?.currentCount ?? 0;
      const target = tile.viewerProgress?.targetCount ?? 1;
      const completed = Boolean(tile.viewerProgress?.completedAt);

      const statusLine = isLocked
        ? "🔒 Pole zostało już zajęte w trybie Lockout."
        : COMMAND_TEXT.bingo.tileProgress(current, target, completed);

      return {
        embeds: [
          lootlogEmbed(
            `🎯 Pole (${tile.row + 1},${tile.col + 1}): ${tile.title}`,
            BINGO_COLOR,
          ).setDescription(statusLine),
        ],
        ephemeral: true,
      };
    }),
};
