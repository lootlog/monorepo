import type { RoleResponseDtoOutput as GuildRole } from "@lootlog/client/main";
import { discordRoleCssColor } from "@lootlog/domain/member-display-role";
import { TextLink } from "@lootlog/ui/components/text-link";
import type { ReactNode } from "react";
import {
  parseDiscordMarkdown,
  type DiscordBlock,
  type DiscordInline,
} from "../utils/discord-markdown";

type DiscordMarkdownContentProps = {
  content: string;
  guildRoles: GuildRole[];
};

const mention = (label: string, color: string | null, key: number) => (
  <span
    key={key}
    style={{
      backgroundColor: color
        ? `${color}22`
        : "color-mix(in oklab, var(--primary) 12%, transparent)",
      borderRadius: "2px",
      color: color ?? "var(--primary)",
    }}
  >
    {label}
  </span>
);

export const DiscordMarkdownContent = ({
  content,
  guildRoles,
}: DiscordMarkdownContentProps) => {
  const roleById = new Map(guildRoles.map((role) => [role.id, role] as const));

  const renderInline = (nodes: readonly DiscordInline[]): ReactNode[] =>
    nodes.map((node, key) => {
      switch (node.type) {
        case "text":
          return node.text;
        case "code":
          return <code key={key}>{node.text}</code>;
        case "strong":
          return <strong key={key}>{renderInline(node.children)}</strong>;
        case "em":
          return <em key={key}>{renderInline(node.children)}</em>;
        case "underline":
          return <u key={key}>{renderInline(node.children)}</u>;
        case "strike":
          return <s key={key}>{renderInline(node.children)}</s>;
        case "spoiler":
          return (
            <span key={key} className="rounded-[3px] bg-[#1e1f22] px-0.5">
              {renderInline(node.children)}
            </span>
          );
        case "link":
          return (
            <TextLink
              key={key}
              href={node.href}
              className="text-[length:inherit]"
            >
              {renderInline(node.children)}
            </TextLink>
          );
        case "roleMention": {
          const role = roleById.get(node.roleId);

          return mention(
            `@${role?.name ?? node.roleId}`,
            role ? (discordRoleCssColor(role.color) ?? null) : null,
            key,
          );
        }

        case "everyoneMention":
          return mention(`@${node.keyword}`, null, key);
      }
    });

  const renderBlocks = (blocks: readonly DiscordBlock[]): ReactNode[] =>
    blocks.map((block, key) => {
      switch (block.type) {
        case "paragraph":
          return <p key={key}>{renderInline(block.children)}</p>;
        case "heading": {
          const Heading = `h${block.level}` as const;

          return <Heading key={key}>{renderInline(block.children)}</Heading>;
        }

        case "subtext":
          return (
            <p key={key} className="text-xs text-[#949ba4]">
              {renderInline(block.children)}
            </p>
          );
        case "quote":
          return (
            <blockquote key={key}>{renderBlocks(block.children)}</blockquote>
          );
        case "codeBlock":
          return (
            <pre key={key}>
              <code>{block.text}</code>
            </pre>
          );
        case "list": {
          const List = block.ordered ? "ol" : "ul";

          return (
            <List
              key={key}
              className={block.ordered ? "list-decimal" : "list-disc"}
            >
              {block.items.map((item, itemKey) => (
                <li key={itemKey}>{renderInline(item)}</li>
              ))}
            </List>
          );
        }
      }
    });

  return renderBlocks(parseDiscordMarkdown(content));
};
