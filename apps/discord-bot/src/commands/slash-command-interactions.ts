import {
  Events,
  MessageFlags,
  type AutocompleteInteraction,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type ClientApplication,
  type StringSelectMenuInteraction,
  type UserContextMenuCommandInteraction,
} from "discord.js";
import { Array as Arr, Effect } from "effect";
import type { LiveBoards } from "#src/bot/live-boards.service";
import { FAILURE_MESSAGES, UNKNOWN_COMMAND } from "./command-messages.js";
import { bingoCommand, bingoTileComponentHandler } from "./bingo-commands.js";
import { documentCommand } from "./doc-commands.js";
import { eventCommand, eventMapComponentHandler } from "./event-commands.js";
import {
  duelCommand,
  noobOfTheDayCommand,
  parasiteCommand,
  unluckyCommand,
} from "./fun-commands.js";
import {
  npcCommand,
  rankingCommand,
  rankingPeriodComponentHandler,
  statisticsCommand,
  statisticsPeriodComponentHandler,
  userStatsContextCommand,
} from "./kill-commands.js";
import {
  createLiveBoardCommand,
  createLiveBoardRefreshHandler,
} from "./live-board-commands.js";
import { cardCommand, itemCommand, lootsCommand } from "./loot-commands.js";
import { CommandFailure } from "./lootlog-client.js";
import { lootlogCommand } from "./lootlog-command.js";
import { onlineCommand } from "./online-command.js";
import {
  abyssCharacterComponentHandler,
  abyssCommand,
  battlesCommand,
  opponentCommand,
} from "./pvp-commands.js";
import {
  reservationCancelComponentHandler,
  reservationsCommand,
} from "./reservation-commands.js";
import {
  VISIBILITY_OPTION,
  type AutocompleteChoice,
  type AutocompleteInvocation,
  type CommandInvocation,
  type CommandMember,
  type CommandReply,
  type CommandServices,
  type ComponentHandler,
  type ComponentInvocation,
  type SlashCommand,
  type UserContextCommand,
  type UserContextInvocation,
} from "./slash-command.js";
import {
  timerActionComponentHandler,
  timerCommand,
  timersCommand,
  timersPageComponentHandler,
} from "./timer-commands.js";
import {
  watchCommand,
  watchItemComponentHandler,
} from "./watched-item-commands.js";

const buildSlashCommands = (
  boards?: LiveBoards,
): ReadonlyArray<SlashCommand> => [
  rankingCommand,
  statisticsCommand,
  npcCommand,
  timersCommand,
  timerCommand,
  reservationsCommand,
  eventCommand,
  bingoCommand,
  lootsCommand,
  itemCommand,
  onlineCommand,
  cardCommand,
  lootlogCommand,
  documentCommand,
  watchCommand,
  abyssCommand,
  battlesCommand,
  opponentCommand,
  createLiveBoardCommand(boards),
  parasiteCommand,
  unluckyCommand,
  duelCommand,
  noobOfTheDayCommand,
];

const USER_CONTEXT_COMMANDS: ReadonlyArray<UserContextCommand> = [
  userStatsContextCommand,
];

const buildComponentHandlers = (
  boards?: LiveBoards,
): ReadonlyArray<ComponentHandler> => [
  rankingPeriodComponentHandler,
  statisticsPeriodComponentHandler,
  timersPageComponentHandler,
  timerActionComponentHandler,
  bingoTileComponentHandler,
  watchItemComponentHandler,
  reservationCancelComponentHandler,
  eventMapComponentHandler,
  abyssCharacterComponentHandler,
  createLiveBoardRefreshHandler(boards),
];

const DEFAULT_SLASH_COMMANDS = buildSlashCommands();

const defaultCommandsByName = new Map(
  DEFAULT_SLASH_COMMANDS.map((command) => [command.definition.name, command]),
);

const DEFAULT_COMPONENT_HANDLERS = buildComponentHandlers();

const AUTOCOMPLETE_BUDGET = "2500 millis";

const wrapReplyEffect = (
  spanName: string,
  spanAttribute: Record<string, string>,
  effect: Effect.Effect<CommandReply, CommandFailure, CommandServices>,
): Effect.Effect<CommandReply, never, CommandServices> =>
  effect.pipe(
    Effect.catchTag("CommandFailure", (failure) =>
      Effect.succeed({
        content: FAILURE_MESSAGES[failure.reason],
        ephemeral: true,
      }),
    ),
    Effect.catchCause((cause) =>
      Effect.logError("Discord interaction failed", cause).pipe(
        Effect.as({ content: FAILURE_MESSAGES.unavailable, ephemeral: true }),
      ),
    ),
    Effect.withSpan(spanName, { attributes: spanAttribute }),
  );

export const answerCommand = (
  commandName: string,
  invocation: CommandInvocation,
  commandsByName: ReadonlyMap<string, SlashCommand> = defaultCommandsByName,
): Effect.Effect<CommandReply, never, CommandServices> => {
  const command = commandsByName.get(commandName);

  if (!command) return Effect.succeed({ content: UNKNOWN_COMMAND });

  return wrapReplyEffect(
    "discord.slash-command",
    { command: commandName },
    command.run(invocation),
  );
};

export const answerComponent = (
  invocation: ComponentInvocation,
  handlers: ReadonlyArray<ComponentHandler> = DEFAULT_COMPONENT_HANDLERS,
): Effect.Effect<CommandReply, never, CommandServices> => {
  const handler = handlers.find(
    (candidate) =>
      invocation.customId === candidate.prefix ||
      invocation.customId.startsWith(`${candidate.prefix}:`),
  );

  if (!handler) {
    return Effect.succeed({ content: UNKNOWN_COMMAND, ephemeral: true });
  }

  return wrapReplyEffect(
    "discord.component-interaction",
    { prefix: handler.prefix },
    handler.run(invocation),
  );
};

export const answerUserContext = (
  commandName: string,
  invocation: UserContextInvocation,
): Effect.Effect<CommandReply, never, CommandServices> => {
  const command = USER_CONTEXT_COMMANDS.find(
    (candidate) => candidate.definition.name === commandName,
  );

  if (!command) return Effect.succeed({ content: UNKNOWN_COMMAND });

  return wrapReplyEffect(
    "discord.user-context-command",
    { command: commandName },
    command.run(invocation),
  );
};

const answerAutocomplete = (
  commandName: string,
  invocation: AutocompleteInvocation,
  commandsByName: ReadonlyMap<string, SlashCommand>,
): Effect.Effect<ReadonlyArray<AutocompleteChoice>, never, CommandServices> => {
  const autocomplete = commandsByName.get(commandName)?.autocomplete;

  if (!autocomplete) return Effect.succeed([]);

  return autocomplete(invocation).pipe(
    Effect.timeout(AUTOCOMPLETE_BUDGET),
    Effect.catchCause(() => Effect.succeed([])),
    Effect.withSpan("discord.slash-command.autocomplete", {
      attributes: { command: commandName },
    }),
  );
};

const DISCORD_MEMBER_BATCH_SIZE = 100;

const commandInvocation = (
  interaction:
    | ChatInputCommandInteraction<"cached" | "raw">
    | AutocompleteInteraction<"cached" | "raw">,
  user: (name: string) => string | null,
): CommandInvocation => ({
  fetchMembers: (ids) =>
    Effect.gen(function* () {
      const guild = interaction.guild;

      if (!guild) return yield* new CommandFailure({ reason: "unavailable" });

      const present = new Map<string, CommandMember>();

      for (const user of Arr.chunksOf(ids, DISCORD_MEMBER_BATCH_SIZE)) {
        const members = yield* Effect.tryPromise({
          try: () => guild.members.fetch({ user, time: 10_000 }),
          catch: () => new CommandFailure({ reason: "unavailable" }),
        });

        for (const [id, member] of members) {
          present.set(id, {
            displayName: member.displayName,
            username: member.user.username,
            avatarUrl: member.displayAvatarURL({ size: 128 }),
          });
        }
      }

      return present;
    }),
  guildId: interaction.guildId,
  channelId: interaction.channelId,
  discordId: interaction.user.id,
  appPermissions: interaction.appPermissions.bitfield,
  memberPermissions: interaction.memberPermissions.bitfield,
  options: {
    subcommand: interaction.options.getSubcommand(false),
    string: (name) => interaction.options.getString(name),
    integer: (name) =>
      interaction.isChatInputCommand()
        ? interaction.options.getInteger(name)
        : null,
    boolean: (name) => interaction.options.getBoolean(name),
    user,
  },
});

const replyPayload = (reply: CommandReply) => ({
  embeds: [...(reply.embeds ?? [])],
  components: [...(reply.components ?? [])],
  files: [...(reply.files ?? [])],
  allowedMentions: { parse: [], users: [...(reply.pings ?? [])] },
});

const handleCommand = (
  interaction: ChatInputCommandInteraction<"cached" | "raw">,
  commandsByName: ReadonlyMap<string, SlashCommand>,
) =>
  Effect.gen(function* () {
    const isPublic = interaction.options.getBoolean(VISIBILITY_OPTION) === true;

    const [, reply] = yield* Effect.all(
      [
        Effect.tryPromise(() =>
          interaction.deferReply(
            isPublic ? {} : { flags: MessageFlags.Ephemeral },
          ),
        ),
        answerCommand(
          interaction.commandName,
          commandInvocation(
            interaction,
            (name) => interaction.options.getUser(name)?.id ?? null,
          ),
          commandsByName,
        ),
      ],
      { concurrency: "unbounded" },
    );

    yield* Effect.tryPromise(() =>
      interaction.editReply({
        content: reply.content ?? null,
        ...replyPayload(reply),
      }),
    );
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.logError("Discord slash command reply failed", cause),
    ),
  );

const handleComponent = (
  interaction:
    | ButtonInteraction<"cached" | "raw">
    | StringSelectMenuInteraction<"cached" | "raw">,
  handlers: ReadonlyArray<ComponentHandler>,
) =>
  Effect.gen(function* () {
    const handler = handlers.find(
      (candidate) =>
        interaction.customId === candidate.prefix ||
        interaction.customId.startsWith(`${candidate.prefix}:`),
    );

    const messageOwnerDiscordId =
      interaction.message.interactionMetadata?.user.id;

    const isForeignPublicClick =
      messageOwnerDiscordId !== undefined &&
      messageOwnerDiscordId !== interaction.user.id &&
      !interaction.message.flags.has(MessageFlags.Ephemeral);

    const canUpdateOriginal =
      handler?.deferMode === "update" && !isForeignPublicClick;

    const invocation: ComponentInvocation = {
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      messageId: interaction.message.id,
      discordId: interaction.user.id,
      messageOwnerDiscordId,
      customId: interaction.customId,
      values: interaction.isStringSelectMenu() ? interaction.values : [],
      appPermissions: interaction.appPermissions.bitfield,
      memberPermissions: interaction.memberPermissions.bitfield,
    };

    const [, reply] = yield* Effect.all(
      [
        Effect.tryPromise(() =>
          canUpdateOriginal
            ? interaction.deferUpdate()
            : interaction.deferReply({ flags: MessageFlags.Ephemeral }),
        ),
        answerComponent(invocation, handlers),
      ],
      { concurrency: "unbounded" },
    );

    if (canUpdateOriginal && (!reply.updateOriginal || reply.ephemeral)) {
      yield* Effect.tryPromise(() =>
        interaction.followUp({
          ...replyPayload(reply),
          content: reply.content ?? "",
          flags: MessageFlags.Ephemeral,
        }),
      );

      return;
    }

    yield* Effect.tryPromise(() =>
      interaction.editReply({
        content: reply.content ?? null,
        ...replyPayload(reply),
      }),
    );
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.logError("Discord component interaction failed", cause),
    ),
  );

const handleUserContext = (
  interaction: UserContextMenuCommandInteraction<"cached" | "raw">,
) =>
  Effect.gen(function* () {
    const [, reply] = yield* Effect.all(
      [
        Effect.tryPromise(() =>
          interaction.deferReply({ flags: MessageFlags.Ephemeral }),
        ),
        answerUserContext(interaction.commandName, {
          guildId: interaction.guildId,
          discordId: interaction.user.id,
          targetDiscordId: interaction.targetId,
          appPermissions: interaction.appPermissions.bitfield,
        }),
      ],
      { concurrency: "unbounded" },
    );

    yield* Effect.tryPromise(() =>
      interaction.editReply({
        content: reply.content ?? null,
        ...replyPayload(reply),
      }),
    );
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.logError("Discord user context command failed", cause),
    ),
  );

const handleAutocomplete = (
  interaction: AutocompleteInteraction<"cached" | "raw">,
  commandsByName: ReadonlyMap<string, SlashCommand>,
) =>
  Effect.gen(function* () {
    const choices = yield* answerAutocomplete(
      interaction.commandName,
      {
        ...commandInvocation(interaction, () => null),
        focused: interaction.options.getFocused(true),
      },
      commandsByName,
    );

    yield* Effect.tryPromise(() => interaction.respond([...choices]));
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.logWarning("Discord autocomplete reply failed", cause),
    ),
  );

const publishCommands = (
  application: ClientApplication,
  slashCommands: ReadonlyArray<SlashCommand>,
) =>
  Effect.tryPromise(() =>
    application.commands.set([
      ...slashCommands.map((command) => command.definition),
      ...USER_CONTEXT_COMMANDS.map((command) => command.definition),
    ]),
  ).pipe(
    Effect.asVoid,
    Effect.catchCause((cause) =>
      Effect.logError("Discord slash command registration failed", cause),
    ),
  );

export const registerSlashCommands = (
  client: Client,
  run: (effect: Effect.Effect<void, never, CommandServices>) => void,
  boards?: LiveBoards,
): void => {
  const slashCommands = buildSlashCommands(boards);

  const commandsByName = new Map(
    slashCommands.map((command) => [command.definition.name, command]),
  );

  const componentHandlers = buildComponentHandlers(boards);

  if (client.isReady()) run(publishCommands(client.application, slashCommands));
  else
    client.once(Events.ClientReady, (readyClient) =>
      run(publishCommands(readyClient.application, slashCommands)),
    );

  client.on(Events.InteractionCreate, (interaction) => {
    if (!interaction.inGuild()) return;

    if (interaction.isChatInputCommand())
      run(handleCommand(interaction, commandsByName));
    else if (interaction.isAutocomplete())
      run(handleAutocomplete(interaction, commandsByName));
    else if (interaction.isButton() || interaction.isStringSelectMenu())
      run(handleComponent(interaction, componentHandlers));
    else if (interaction.isUserContextMenuCommand())
      run(handleUserContext(interaction));
  });
};
