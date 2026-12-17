export type DiscordInline =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "code"; readonly text: string }
  | {
      readonly type: "strong" | "em" | "underline" | "strike" | "spoiler";
      readonly children: readonly DiscordInline[];
    }
  | {
      readonly type: "link";
      readonly href: string;
      readonly children: readonly DiscordInline[];
    }
  | { readonly type: "roleMention"; readonly roleId: string }
  | { readonly type: "everyoneMention"; readonly keyword: "everyone" | "here" };

export type DiscordBlock =
  | { readonly type: "paragraph"; readonly children: readonly DiscordInline[] }
  | {
      readonly type: "heading";
      readonly level: 1 | 2 | 3;
      readonly children: readonly DiscordInline[];
    }
  | { readonly type: "subtext"; readonly children: readonly DiscordInline[] }
  | { readonly type: "quote"; readonly children: readonly DiscordBlock[] }
  | { readonly type: "codeBlock"; readonly text: string }
  | {
      readonly type: "list";
      readonly ordered: boolean;
      readonly items: readonly (readonly DiscordInline[])[];
    };

type InlineRule = {
  readonly pattern: RegExp;
  readonly parse: (match: RegExpExecArray) => DiscordInline;
};

const wrap =
  (type: "strong" | "em" | "underline" | "strike" | "spoiler") =>
  (match: RegExpExecArray): DiscordInline => ({
    type,
    children: parseDiscordInline(match[1] ?? ""),
  });

const INLINE_RULES: readonly InlineRule[] = [
  {
    pattern: /^`([^`]+)`/u,
    parse: (match) => ({ type: "code", text: match[1] ?? "" }),
  },
  {
    pattern: /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/u,
    parse: (match) => ({
      type: "link",
      href: match[2] ?? "",
      children: parseDiscordInline(match[1] ?? ""),
    }),
  },
  {
    pattern: /^https?:\/\/[^\s<]*[^\s<.,:;"')\]]/u,
    parse: (match) => ({
      type: "link",
      href: match[0],
      children: [{ type: "text", text: match[0] }],
    }),
  },
  {
    pattern: /^<@&(\d+)>/u,
    parse: (match) => ({ type: "roleMention", roleId: match[1] ?? "" }),
  },
  {
    pattern: /^@(everyone|here)\b/u,
    parse: (match) => ({
      type: "everyoneMention",
      keyword: match[1] === "here" ? "here" : "everyone",
    }),
  },
  { pattern: /^\*\*([\s\S]+?)\*\*(?!\*)/u, parse: wrap("strong") },
  { pattern: /^__([\s\S]+?)__(?!_)/u, parse: wrap("underline") },
  { pattern: /^\*(?!\s)([\s\S]*?\S)\*(?!\*)/u, parse: wrap("em") },
  { pattern: /^_(?!\s)([\s\S]*?\S)_(?![\p{L}\p{N}_])/u, parse: wrap("em") },
  { pattern: /^~~([\s\S]+?)~~/u, parse: wrap("strike") },
  { pattern: /^\|\|([\s\S]+?)\|\|/u, parse: wrap("spoiler") },
];

const INLINE_TRIGGER = /[`[h<@*_~|]/u;

export const parseDiscordInline = (source: string): DiscordInline[] => {
  const nodes: DiscordInline[] = [];
  let text = "";
  let rest = source;

  const flushText = () => {
    if (text) nodes.push({ type: "text", text });

    text = "";
  };

  while (rest) {
    const rule = INLINE_TRIGGER.test(rest[0] ?? "")
      ? INLINE_RULES.find(({ pattern }) => pattern.test(rest))
      : undefined;

    const match = rule?.pattern.exec(rest);

    if (rule && match) {
      flushText();
      nodes.push(rule.parse(match));
      rest = rest.slice(match[0].length);
    } else {
      text += rest[0];
      rest = rest.slice(1);
    }
  }

  flushText();

  return nodes;
};

const CODE_FENCE = /^```/u;

const HEADING = /^(#{1,3}) (.*)$/u;

const SUBTEXT = /^-# (.*)$/u;

const QUOTE_LINE = /^> ?(.*)$/u;

const QUOTE_REST = /^>>> ?([\s\S]*)$/u;

const LIST_ITEM = /^(?:([-*])|\d+\.) (.*)$/u;

type BlockMatch = { readonly blocks: DiscordBlock[]; readonly next: number };

type BlockRule = (lines: readonly string[], index: number) => BlockMatch | null;

const lineAt = (lines: readonly string[], index: number) => lines[index] ?? "";

const quoteRest: BlockRule = (lines, index) => {
  const match = QUOTE_REST.exec(lineAt(lines, index));

  if (!match) return null;

  const quoted = [match[1] ?? "", ...lines.slice(index + 1)].join("\n");

  return {
    blocks: [{ type: "quote", children: parseDiscordMarkdown(quoted) }],
    next: lines.length,
  };
};

const codeBlock: BlockRule = (lines, index) => {
  if (!CODE_FENCE.test(lineAt(lines, index))) return null;

  const closing = lines.findIndex(
    (line, lineIndex) => lineIndex > index && CODE_FENCE.test(line),
  );

  if (closing === -1) return null;

  return {
    blocks: [
      { type: "codeBlock", text: lines.slice(index + 1, closing).join("\n") },
    ],
    next: closing + 1,
  };
};

const heading: BlockRule = (lines, index) => {
  const match = HEADING.exec(lineAt(lines, index));

  if (!match) return null;

  const depth = match[1]?.length;

  return {
    blocks: [
      {
        type: "heading",
        level: depth === 3 ? 3 : depth === 2 ? 2 : 1,
        children: parseDiscordInline(match[2] ?? ""),
      },
    ],
    next: index + 1,
  };
};

const subtext: BlockRule = (lines, index) => {
  const match = SUBTEXT.exec(lineAt(lines, index));

  if (!match) return null;

  return {
    blocks: [{ type: "subtext", children: parseDiscordInline(match[1] ?? "") }],
    next: index + 1,
  };
};

const quoteLines: BlockRule = (lines, index) => {
  const quoted: string[] = [];
  let next = index;

  for (
    let match = QUOTE_LINE.exec(lineAt(lines, next));
    match;
    match = QUOTE_LINE.exec(lineAt(lines, next))
  ) {
    quoted.push(match[1] ?? "");
    next += 1;
  }

  if (quoted.length === 0) return null;

  return {
    blocks: [
      { type: "quote", children: parseDiscordMarkdown(quoted.join("\n")) },
    ],
    next,
  };
};

const list: BlockRule = (lines, index) => {
  const first = LIST_ITEM.exec(lineAt(lines, index));

  if (!first) return null;

  const ordered = first[1] === undefined;
  const items: DiscordInline[][] = [];
  let next = index;

  for (
    let match: RegExpExecArray | null = first;
    match && (match[1] === undefined) === ordered;
    match = LIST_ITEM.exec(lineAt(lines, next))
  ) {
    items.push(parseDiscordInline(match[2] ?? ""));
    next += 1;
  }

  return { blocks: [{ type: "list", ordered, items }], next };
};

const BLOCK_RULES: readonly BlockRule[] = [
  quoteRest,
  codeBlock,
  heading,
  subtext,
  quoteLines,
  list,
];

const matchBlock = (lines: readonly string[], index: number) =>
  BLOCK_RULES.reduce<BlockMatch | null>(
    (found, rule) => found ?? rule(lines, index),
    null,
  );

export const parseDiscordMarkdown = (source: string): DiscordBlock[] => {
  const lines = source.split("\n");
  const blocks: DiscordBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const block = matchBlock(lines, index);

    if (block) {
      blocks.push(...block.blocks);
      index = block.next;
      continue;
    }

    const paragraph = [lineAt(lines, index)];

    index += 1;

    while (index < lines.length && !matchBlock(lines, index)) {
      paragraph.push(lineAt(lines, index));
      index += 1;
    }

    blocks.push({
      type: "paragraph",
      children: parseDiscordInline(paragraph.join("\n")),
    });
  }

  return blocks;
};
