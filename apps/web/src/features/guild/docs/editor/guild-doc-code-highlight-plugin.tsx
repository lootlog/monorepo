import { useEffect } from "react";
import { registerCodeHighlighting } from "@lexical/code-prism";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

export const GuildDocCodeHighlightPlugin = () => {
  const [editor] = useLexicalComposerContext();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- registers Lexical code highlighting
  useEffect(() => registerCodeHighlighting(editor), [editor]);

  return null;
};
