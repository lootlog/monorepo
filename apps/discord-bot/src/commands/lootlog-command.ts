import { docsPageUrl } from "@lootlog/domain/public-sites";
import { escapeMarkdown } from "discord.js";
import { Effect } from "effect";
import { REQUIRED_NOTIFICATION_PERMISSIONS } from "#src/bot/required-notification-permissions";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand, visibilityOption } from "./command-builders.js";
import { COMMAND_TEXT } from "./command-messages.js";
import { memberSession } from "./lootlog-client.js";
import {
  linkButtons,
  lootlogEmbed,
  organizationUrl,
  type SlashCommand,
} from "./slash-command.js";

const text = COMMAND_TEXT.lootlog;

export const lootlogCommand: SlashCommand = {
  definition: guildCommand("lootlog", text.description)
    .addSubcommand((subcommand) =>
      subcommand
        .setName("link")
        .setDescription(text.linkDescription)
        .addBooleanOption(visibilityOption),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("diagnostyka")
        .setDescription(text.diagnosticsDescription),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("uprawnienia")
        .setDescription(COMMAND_TEXT.permissions.description),
    )
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;

      if (invocation.options.subcommand === "uprawnienia") {
        const session = yield* memberSession(invocation);

        const [roles, targets] = yield* Effect.all(
          [
            session.api.listGuildRoles,
            session.api.listGuildNotificationTargets.pipe(
              Effect.catchTag("CommandFailure", () => Effect.succeed([])),
            ),
          ],
          { concurrency: "unbounded" },
        );

        const roleLines = roles
          .filter((role) => role.permissions.length > 0)
          .slice(0, 15)
          .map((role) => {
            const range =
              role.lvlRangeFrom !== null || role.lvlRangeTo !== null
                ? ` [${role.lvlRangeFrom ?? 0}–${role.lvlRangeTo ?? "∞"} lvl]`
                : "";

            return `• **${escapeMarkdown(role.name)}**${range}: \`${role.permissions.length}\` uprawnień`;
          });

        const targetLines = targets.slice(0, 15).map((target) => {
          const state = !target.active
            ? "⚪ wyłączony"
            : target.canSend
              ? "✅ gotowy"
              : "⚠️ brak uprawnień bota";

          return `• <#${target.externalId}> — ${state}`;
        });

        return {
          embeds: [
            lootlogEmbed(COMMAND_TEXT.permissions.title).addFields(
              {
                name: COMMAND_TEXT.permissions.rolesField,
                value:
                  roleLines.length === 0
                    ? COMMAND_TEXT.permissions.rolesEmpty
                    : roleLines.join("\n"),
              },
              {
                name: COMMAND_TEXT.permissions.targetsField,
                value:
                  targetLines.length === 0
                    ? COMMAND_TEXT.permissions.targetsEmpty
                    : targetLines.join("\n"),
              },
            ),
          ],
          components: linkButtons({
            label: COMMAND_TEXT.buttons.openLootlog,
            url: organizationUrl(webAppUrl, invocation.guildId, "/settings"),
          }),
          ephemeral: true,
        };
      }

      if (invocation.options.subcommand !== "diagnostyka") {
        return {
          embeds: [lootlogEmbed(text.linkTitle).setDescription(text.linkBody)],
          components: linkButtons(
            {
              label: COMMAND_TEXT.buttons.openLootlog,
              url: organizationUrl(webAppUrl, invocation.guildId),
            },
            {
              label: COMMAND_TEXT.buttons.installation,
              url: docsPageUrl("installation"),
            },
          ),
        };
      }

      const account = yield* memberSession(invocation).pipe(
        Effect.as(text.accountLinked),
        Effect.catch((error) =>
          Effect.succeed(
            error.reason === "not-linked"
              ? text.accountNotLinked
              : text.accountUnavailable,
          ),
        ),
      );

      const missing = REQUIRED_NOTIFICATION_PERMISSIONS.filter(
        ({ flag }) => (invocation.appPermissions & flag) !== flag,
      ).map(({ name }) => name);

      return {
        embeds: [
          lootlogEmbed(text.diagnosticsTitle).addFields(
            { name: text.account, value: account },
            {
              name: text.channel,
              value:
                missing.length === 0
                  ? text.channelReady
                  : text.channelMissing(missing.join(", ")),
            },
          ),
        ],
        components: linkButtons({
          label: COMMAND_TEXT.buttons.openLootlog,
          url: organizationUrl(webAppUrl, invocation.guildId),
        }),
      };
    }),
};
