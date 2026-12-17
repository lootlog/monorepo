import { Option, Schema } from "effect";
import type { JsonValue } from "#src/database/json";

interface LexicalNode {
  readonly type?: string | undefined;
  readonly text?: string | undefined;
  readonly tag?: string | undefined;
  readonly listType?: string | undefined;
  readonly itemName?: string | undefined;
  readonly name?: string | undefined;
  readonly fallbackName?: string | undefined;
  readonly children?: ReadonlyArray<LexicalNode> | undefined;
}

const LexicalNodeSchema: Schema.Codec<LexicalNode> = Schema.Struct({
  type: Schema.optional(Schema.String),
  text: Schema.optional(Schema.String),
  tag: Schema.optional(Schema.String),
  listType: Schema.optional(Schema.String),
  itemName: Schema.optional(Schema.String),
  name: Schema.optional(Schema.String),
  fallbackName: Schema.optional(Schema.String),
  children: Schema.optional(
    Schema.Array(Schema.suspend(() => LexicalNodeSchema)),
  ),
});

const LexicalDocumentSchema = Schema.Struct({
  root: LexicalNodeSchema,
});

const decodeLexicalDocument = Schema.decodeUnknownOption(LexicalDocumentSchema);

const extractInline = (node: LexicalNode): string => {
  if (node.type === "text") return node.text ?? "";

  if (node.type === "linebreak") return "\n";

  if (node.type === "guild-doc-item" || node.type === "item") {
    return `\`${node.itemName ?? node.name ?? "Przedmiot"}\``;
  }

  if (node.type === "guild-doc-member" || node.type === "mention") {
    return `@${node.fallbackName ?? node.name ?? "Członek"}`;
  }

  if (!node.children) return "";

  return node.children.map(extractInline).join("");
};

const extractBlock = (node: LexicalNode): string => {
  if (node.type === "heading") {
    const text = extractInline(node).trim();

    if (!text) return "";

    return node.tag === "h1" ? `## ${text}` : `### ${text}`;
  }

  if (node.type === "list" && node.children) {
    return node.children
      .map((item, index) => {
        const text = extractInline(item).trim();

        if (!text) return "";

        return node.listType === "number"
          ? `${index + 1}. ${text}`
          : `• ${text}`;
      })
      .filter(Boolean)
      .join("\n");
  }

  if (node.type === "quote") {
    const text = extractInline(node).trim();

    return text ? `> ${text}` : "";
  }

  if (node.type === "horizontalrule") return "---";

  return extractInline(node).trim();
};

export const extractLexicalPlainText = (
  content: JsonValue,
  maxLength = 3500,
): string => {
  const decoded = decodeLexicalDocument(content);

  if (Option.isNone(decoded)) return "";

  const children = decoded.value.root.children ?? [];
  const full = children.map(extractBlock).filter(Boolean).join("\n\n").trim();

  if (full.length <= maxLength) return full;

  return `${full.slice(0, maxLength - 1)}…`;
};
