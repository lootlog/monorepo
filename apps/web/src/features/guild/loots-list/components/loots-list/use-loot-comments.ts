import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGuildId } from "@/hooks/context/use-guild-id";
import {
  invalidateGetLootComments,
  useCreateLootComment,
  useGetLootComments,
} from "@lootlog/client/main";

export const LOOT_COMMENT_MAX_LENGTH = 256;

export const useLootComments = (lootId: number, enabled = true) => {
  const guildId = useGuildId();
  const queryClient = useQueryClient();
  const [value, setValue] = useState("");

  const commentsQuery = useGetLootComments(
    { guildId: guildId ?? "", lootId },
    { query: { enabled: enabled && !!guildId && !!lootId } },
  );

  const { mutate: createComment, isPending } = useCreateLootComment({
    mutation: {
      onSuccess: async () => {
        if (!guildId) {
          return;
        }

        await invalidateGetLootComments(queryClient, {
          guildId,
          lootId,
        });
        setValue("");
      },
    },
  });

  const normalizedValue = value.trim();

  const isSubmitDisabled =
    normalizedValue.length === 0 ||
    value.length > LOOT_COMMENT_MAX_LENGTH ||
    isPending;

  const submit = () => {
    if (isSubmitDisabled || !guildId) {
      return;
    }

    createComment({
      pathParams: { guildId, lootId },
      data: { content: normalizedValue },
    });
  };

  return {
    commentsQuery,
    value,
    setValue,
    submit,
    isPending,
    isSubmitDisabled,
  };
};

export type LootCommentsState = ReturnType<typeof useLootComments>;
