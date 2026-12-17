import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect } from "react";
import { registerGuildDocItemIdTransform } from "./guild-doc-item-id-transform";

export const GuildDocItemIdPlugin = () => {
  const [editor] = useLexicalComposerContext();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- registers the Lexical item id node transform
  useEffect(() => registerGuildDocItemIdTransform(editor), [editor]);

  return null;
};
