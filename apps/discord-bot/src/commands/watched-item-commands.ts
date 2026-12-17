import { escapeMarkdown } from "discord.js";
import { Effect } from "effect";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand } from "./command-builders.js";
import { COMMAND_TEXT, rarityLabel } from "./command-messages.js";
import { LootlogClient, memberSession } from "./lootlog-client.js";
import {
  choice,
  linkButtons,
  lootlogEmbed,
  MAX_AUTOCOMPLETE_CHOICES,
  type ComponentHandler,
  type SlashCommand,
} from "./slash-command.js";

const ITEM_OPTION = "przedmiot";

const WORLD_OPTION = "swiat";

const WATCHED_OPTION = "wpis";

export const WATCH_BUTTON_PREFIX = "ll:watch";

const encodeItemChoice = (id: number, name: string) =>
  `${id}|${name}`.slice(0, 100);

const decodeItemChoice = (raw: string) => {
  const separator = raw.indexOf("|");

  if (separator <= 0) return null;

  const id = Number(raw.slice(0, separator));
  const name = raw.slice(separator + 1).trim();

  if (!Number.isInteger(id) || id <= 0 || name.length === 0) return null;

  return { id, name };
};

export const watchCommand: SlashCommand = {
  definition: guildCommand("obserwuj", COMMAND_TEXT.watch.description)
    .addSubcommand((sub) =>
      sub.setName("lista").setDescription(COMMAND_TEXT.watch.listDescription),
    )
    .addSubcommand((sub) =>
      sub
        .setName("dodaj")
        .setDescription(COMMAND_TEXT.watch.addDescription)
        .addStringOption((opt) =>
          opt
            .setName(ITEM_OPTION)
            .setDescription(COMMAND_TEXT.watch.itemOption)
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addStringOption((opt) =>
          opt
            .setName(WORLD_OPTION)
            .setDescription(COMMAND_TEXT.watch.worldOption)
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName("usun")
        .setDescription(COMMAND_TEXT.watch.removeDescription)
        .addStringOption((opt) =>
          opt
            .setName(WATCHED_OPTION)
            .setDescription(COMMAND_TEXT.watch.watchedIdOption)
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    .toJSON(),
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      if (invocation.focused.name === ITEM_OPTION) {
        const client = yield* LootlogClient;

        const { hits } = yield* client.catalog.searchItems({
          search: invocation.focused.value,
          limit: MAX_AUTOCOMPLETE_CHOICES,
        });

        return hits.flatMap((item) => {
          if (item.id === undefined) return [];

          const rarity = item.rarity ? rarityLabel(item.rarity) : undefined;

          return [
            choice(
              `${item.name} (${item.lvl} lvl${rarity ? `, ${rarity.toLowerCase()}` : ""})`,
              encodeItemChoice(item.id, item.name),
            ),
          ];
        });
      }

      if (invocation.focused.name === WATCHED_OPTION) {
        const session = yield* memberSession(invocation);
        const items = yield* session.api.listUserWatchedItems;
        const query = invocation.focused.value.trim().toLowerCase();

        return items
          .filter((item) =>
            query.length === 0
              ? true
              : item.itemName.toLowerCase().includes(query) ||
                item.world.toLowerCase().includes(query),
          )
          .slice(0, MAX_AUTOCOMPLETE_CHOICES)
          .map((item) =>
            choice(`${item.itemName} · ${item.world}`, String(item.id)),
          );
      }

      return [];
    }).pipe(Effect.catchTag("CommandFailure", () => Effect.succeed([]))),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const sub = invocation.options.subcommand;

      const manageButtons = linkButtons({
        label: COMMAND_TEXT.buttons.openLootlog,
        url: new URL("/@me/notifications", webAppUrl).toString(),
      });

      if (sub === "dodaj") {
        const parsed = decodeItemChoice(
          invocation.options.string(ITEM_OPTION) ?? "",
        );

        const world = invocation.options.string(WORLD_OPTION)?.trim() ?? "";

        if (!parsed || !world) {
          return {
            content:
              "⚠️ Wybierz przedmiot z podpowiedzi katalogu i podaj nazwę świata.",
            ephemeral: true,
          };
        }

        const created = yield* session.api.createUserWatchedItem({
          itemId: parsed.id,
          itemName: parsed.name,
          world,
          guildId: session.guildId,
        });

        return {
          content: COMMAND_TEXT.watch.added(
            escapeMarkdown(created.itemName),
            escapeMarkdown(created.world),
          ),
          components: manageButtons,
          ephemeral: true,
        };
      }

      if (sub === "usun") {
        const rawId = invocation.options.string(WATCHED_OPTION) ?? "";
        const id = Number(rawId);

        if (!Number.isInteger(id) || id <= 0) {
          return {
            content: "⚠️ Wybierz obserwowany przedmiot z podpowiedzi.",
            ephemeral: true,
          };
        }

        yield* session.api.deleteUserWatchedItem(id);

        return { content: COMMAND_TEXT.watch.removed, ephemeral: true };
      }

      const items = yield* session.api.listUserWatchedItems;

      const lines = items.map(
        (item) =>
          `${item.enabled ? "🔔" : "🔕"} **${escapeMarkdown(item.itemName)}** · 🌍 ${escapeMarkdown(item.world)} (\`#${item.id}\`)`,
      );

      return {
        embeds: [
          lootlogEmbed(COMMAND_TEXT.watch.listTitle).setDescription(
            lines.length === 0
              ? COMMAND_TEXT.watch.listEmpty
              : lines.join("\n"),
          ),
        ],
        components: manageButtons,
        ephemeral: true,
      };
    }),
};

export const watchItemComponentHandler: ComponentHandler = {
  prefix: WATCH_BUTTON_PREFIX,
  run: (invocation) =>
    Effect.gen(function* () {
      const [, , rawItemId, world, ...nameParts] =
        invocation.customId.split(":");

      const itemId = Number(rawItemId);
      const itemName = nameParts.join(":");

      if (!Number.isInteger(itemId) || itemId <= 0 || !world || !itemName) {
        return {
          content: "⚠️ Nieprawidłowe dane przedmiotu.",
          ephemeral: true,
        };
      }

      const session = yield* memberSession(invocation);

      const created = yield* session.api.createUserWatchedItem({
        itemId,
        itemName,
        world,
        guildId: session.guildId,
      });

      return {
        content: COMMAND_TEXT.watch.added(
          escapeMarkdown(created.itemName),
          escapeMarkdown(created.world),
        ),
        ephemeral: true,
      };
    }),
};
