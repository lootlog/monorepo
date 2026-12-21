import type { FC } from "react";
import { SendHorizontal } from "lucide-react";
import { useTranslation } from "@/i18n/translation";
import { useShallow } from "zustand/react/shallow";
import { GuildTargetSelect } from "@/components/guild-target-select";
import { IconButton } from "@/components/ui/icon-button";
import { Kbd } from "@/components/ui/kbd";
import { ChatComposeField } from "@/features/chat/components/chat-compose-field";
import { ChatComposeModeMenu } from "@/features/chat/components/chat-compose-mode-menu";
import { ChatMentionSuggestions } from "@/features/chat/components/chat-mention-suggestions";
import { useChatInputController } from "@/features/chat/components/use-chat-input-controller";
import { useMobileMode } from "@/hooks/ui/use-mobile-mode";
import { useGuildTargets } from "@/hooks/use-guild-targets";
import { useChatStore } from "@/store/chat.store";
import { clearCommandDraft, COMMAND_DRAFT_KEY } from "../command-draft";
import { getCommandMode, toggleCommandMode } from "../command-mode.helpers";
import { CommandModeToggle } from "./command-mode-toggle";

type CommandComposerProps = {
  onClose: () => void;
};

export const CommandComposer: FC<CommandComposerProps> = ({ onClose }) => {
  const { t } = useTranslation("command");
  const { t: tChat } = useTranslation("chat");
  const { t: tCommon } = useTranslation("common");
  const { isMobile } = useMobileMode();

  const { commandGuildId, setCommandGuildId } = useChatStore(
    useShallow((state) => ({
      commandGuildId: state.commandGuildId,
      setCommandGuildId: state.setCommandGuildId,
    })),
  );

  const [targetGuildId] = useGuildTargets(
    commandGuildId ? [commandGuildId] : [],
  );

  const controller = useChatInputController({
    selectedGuildId: targetGuildId,
    autofocus: true,
    draftKey: COMMAND_DRAFT_KEY,
    handlesReplies: false,
    onSubmitted: onClose,
    onEscape: () => {
      clearCommandDraft();
      onClose();
    },
  });

  const {
    messageValue,
    isPending,
    activeSuggestions,
    suggestionMode,
    isMentionSuggestionsOpen,
    isFetchingMemberNames,
    isFetchingRoleNames,
    showMentionSuggestionNoResults,
    selectedMentionIndex,
    handleSuggestionSelect,
    handleSubmit,
    replaceMessage,
    focusEditorCaret,
    caretIndex,
  } = controller;

  const mode = getCommandMode(messageValue);
  const hasTarget = targetGuildId !== undefined;

  return (
    <div className="ll:relative">
      <div className="ll:relative ll:flex ll:h-11 ll:items-center ll:gap-2 ll:px-3">
        <ChatComposeModeMenu
          controller={controller}
          side="bottom"
          iconClassName="ll:size-4"
          className="ll:-ml-1"
        />
        <ChatComposeField
          controller={controller}
          size="md"
          shellClassName="ll:h-full"
          className="ll:self-stretch"
        />
        {isPending ? null : isMobile ? (
          <IconButton
            label={tCommon("actions.send")}
            disabled={messageValue.trim().length === 0}
            onClick={() => void handleSubmit()}
          >
            <SendHorizontal className="ll:size-4" aria-hidden="true" />
          </IconButton>
        ) : (
          <Kbd aria-hidden className="ll:shrink-0">
            Enter
          </Kbd>
        )}
        <ChatMentionSuggestions
          placement="below"
          suggestionMode={suggestionMode}
          suggestions={activeSuggestions}
          isOpen={suggestionMode !== null && activeSuggestions.length > 0}
          isLoading={
            isMentionSuggestionsOpen &&
            (isFetchingMemberNames || isFetchingRoleNames)
          }
          showNoResults={showMentionSuggestionNoResults}
          selectedIndex={selectedMentionIndex}
          onSelect={handleSuggestionSelect}
        />
      </div>
      <div className="ll:flex ll:items-center ll:gap-1 ll:rounded-b-lg ll:border-0 ll:border-t ll:border-solid ll:border-separator ll:bg-white/[0.03] ll:px-1.5 ll:py-1.5">
        <GuildTargetSelect
          aria-label={t("target.label")}
          value={targetGuildId}
          disabled={isPending}
          className="ll:w-auto ll:max-w-56"
          onValueChange={(guildId) => {
            setCommandGuildId(guildId);
            focusEditorCaret(caretIndex);
          }}
        />
        <div className="ll:ml-auto ll:flex ll:shrink-0 ll:items-center ll:gap-0.5">
          <CommandModeToggle
            prefix="!"
            label={tChat("input.modes.notification")}
            pressed={mode === "notification"}
            disabled={isPending || !hasTarget}
            onToggle={() =>
              replaceMessage(toggleCommandMode(messageValue, "notification"))
            }
          />
          <CommandModeToggle
            prefix="/grp"
            label={tChat("input.modes.party")}
            pressed={mode === "party"}
            disabled={isPending || !hasTarget}
            onToggle={() =>
              replaceMessage(toggleCommandMode(messageValue, "party"))
            }
          />
        </div>
      </div>
    </div>
  );
};
