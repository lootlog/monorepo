import { describe, expect, test } from "vitest";
import { parseDiscordInline, parseDiscordMarkdown } from "./discord-markdown";

describe("parseDiscordMarkdown", () => {
  test("reads Discord's own emphasis, spoilers and role mentions", () => {
    expect(
      parseDiscordInline("**Heros** __żyje__ ||spoiler|| <@&42> @here"),
    ).toEqual([
      { type: "strong", children: [{ type: "text", text: "Heros" }] },
      { type: "text", text: " " },
      { type: "underline", children: [{ type: "text", text: "żyje" }] },
      { type: "text", text: " " },
      { type: "spoiler", children: [{ type: "text", text: "spoiler" }] },
      { type: "text", text: " " },
      { type: "roleMention", roleId: "42" },
      { type: "text", text: " " },
      { type: "everyoneMention", keyword: "here" },
    ]);
  });

  test("links only http addresses and keeps snake_case words as text", () => {
    expect(
      parseDiscordInline(
        "[mapa](javascript:alert(1)) https://lootlog.pl. snake_case_name",
      ),
    ).toEqual([
      { type: "text", text: "[mapa](javascript:alert(1)) " },
      {
        type: "link",
        href: "https://lootlog.pl",
        children: [{ type: "text", text: "https://lootlog.pl" }],
      },
      { type: "text", text: ". snake_case_name" },
    ]);
  });

  test("splits headings, quotes, lists and code blocks from paragraph lines", () => {
    expect(
      parseDiscordMarkdown(
        "# Tytan\nlinia 1\nlinia 2\n> cytat\n- a\n- b\n```\n**surowe**\n```",
      ),
    ).toEqual([
      {
        type: "heading",
        level: 1,
        children: [{ type: "text", text: "Tytan" }],
      },
      {
        type: "paragraph",
        children: [{ type: "text", text: "linia 1\nlinia 2" }],
      },
      {
        type: "quote",
        children: [
          { type: "paragraph", children: [{ type: "text", text: "cytat" }] },
        ],
      },
      {
        type: "list",
        ordered: false,
        items: [[{ type: "text", text: "a" }], [{ type: "text", text: "b" }]],
      },
      { type: "codeBlock", text: "**surowe**" },
    ]);
  });
});
