import { defineRule } from "@oxlint/plugins";

import { TEST_FILE } from "../ast.ts";

const PRODUCT_LOCALE_TAG = "pl-PL";

const MESSAGE =
  "Hardcoded product locale: import `PRODUCT_LOCALE` (or a formatter) from " +
  "`@lootlog/domain/locale` so every surface formats the same way.";

export const noProductLocaleLiteralRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow the product locale tag as a string literal.",
    },
    schema: [],
  },
  create(context) {
    if (TEST_FILE.test(context.filename)) return {};

    return {
      Literal(node) {
        if (node.value !== PRODUCT_LOCALE_TAG) return;

        context.report({ node, message: MESSAGE });
      },
    };
  },
});
