import { defineRule } from "@oxlint/plugins";

import { memberPath } from "../ast.ts";

const MESSAGE =
  "React 19 passes `ref` as a prop: declare `ref` in the component's props " +
  "and drop `forwardRef` and its `displayName`.";

export const noForwardRefRule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Disallow `forwardRef` in React 19 components." },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (memberPath(node.callee)?.at(-1) !== "forwardRef") return;

        context.report({ node: node.callee, message: MESSAGE });
      },
    };
  },
});
