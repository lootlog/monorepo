import { Effect } from "effect";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand, visibilityOption } from "./command-builders.js";
import { COMMAND_TEXT } from "./command-messages.js";
import { memberSession } from "./lootlog-client.js";
import {
  choice,
  discordTime,
  lootlogEmbed,
  MAX_AUTOCOMPLETE_CHOICES,
  openInLootlog,
  type SlashCommand,
} from "./slash-command.js";

const DOC_OPTION = "dokument";

export const documentCommand: SlashCommand = {
  definition: guildCommand("dokument", COMMAND_TEXT.docs.description)
    .addStringOption((option) =>
      option
        .setName(DOC_OPTION)
        .setDescription(COMMAND_TEXT.docs.docOption)
        .setRequired(true)
        .setAutocomplete(true),
    )
    .addBooleanOption(visibilityOption)
    .toJSON(),
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const docs = yield* session.api.listGuildDocs;
      const query = invocation.focused.value.trim().toLowerCase();

      return docs
        .filter((doc) =>
          query.length === 0 ? true : doc.title.toLowerCase().includes(query),
        )
        .slice(0, MAX_AUTOCOMPLETE_CHOICES)
        .map((doc) => choice(doc.title, doc.id));
    }).pipe(Effect.catchTag("CommandFailure", () => Effect.succeed([]))),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const docId = invocation.options.string(DOC_OPTION) ?? "";

      const doc = yield* session.api.getGuildDoc(docId).pipe(
        Effect.catchIf(
          (failure) => failure.reason === "not-found",
          () => Effect.succeed(null),
        ),
      );

      if (!doc) return { content: COMMAND_TEXT.docs.notFound };

      const description =
        doc.contentText.trim().length > 0
          ? doc.contentText
          : COMMAND_TEXT.docs.empty;

      const embed = lootlogEmbed(COMMAND_TEXT.docs.title(doc.title))
        .setDescription(description)
        .setFooter({
          text: `${COMMAND_TEXT.docs.footer(doc.updatedByName)}`,
        })
        .addFields({
          name: "Zaktualizowano",
          value: discordTime(doc.updatedAt, "f"),
          inline: true,
        });

      return {
        embeds: [embed],
        components: openInLootlog(
          webAppUrl,
          session.guildId,
          `/docs/${encodeURIComponent(doc.id)}`,
        ),
      };
    }),
};
