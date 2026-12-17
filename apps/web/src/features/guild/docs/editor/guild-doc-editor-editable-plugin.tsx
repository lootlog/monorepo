import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

type GuildDocEditorEditablePluginProps = {
  editable: boolean;
};

export const GuildDocEditorEditablePlugin = ({
  editable,
}: GuildDocEditorEditablePluginProps) => {
  const [editor] = useLexicalComposerContext();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- sets the Lexical editor editable mode
  useEffect(() => {
    editor.setEditable(editable);
  }, [editable, editor]);

  return null;
};
