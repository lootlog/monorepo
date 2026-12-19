import { defineRule } from "@oxlint/plugins";

const SHARED_HOOKS: ReadonlyMap<string, string> = new Map([
  ["useLocalStorage", "@lootlog/ui/hooks/use-local-storage"],
  ["useDebounceCallback", "@lootlog/ui/hooks/use-debounced-query"],
  ["useDebounceValue", "@lootlog/ui/hooks/use-debounced-query"],
  ["useCopyToClipboard", "@lootlog/ui/hooks/use-clipboard-copy"],
]);

const SHARED_HOOK_OWNER = /[\\/]packages[\\/]ui[\\/]src[\\/]hooks[\\/]/u;

export const preferSharedHookRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow usehooks-ts hooks that have a shared Lootlog equivalent.",
    },
    schema: [],
  },
  create(context) {
    if (SHARED_HOOK_OWNER.test(context.filename)) return {};

    return {
      ImportDeclaration(node) {
        if (node.source.value !== "usehooks-ts") return;

        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") continue;

          const imported =
            specifier.imported.type === "Identifier"
              ? specifier.imported.name
              : specifier.imported.value;

          const shared = SHARED_HOOKS.get(imported);

          if (shared === undefined) continue;

          context.report({
            node: specifier,
            message: `\`${imported}\` from usehooks-ts has a shared equivalent: use \`${shared}\`.`,
          });
        }
      },
    };
  },
});
