import { expect, test } from "bun:test";

import { duplicatedWindowCounts } from "./duplication-ratchet.ts";

const statements = (prefix: string, count: number) =>
  Array.from(
    { length: count },
    (_, index) =>
      `  const ${prefix}Value${index} = compute${prefix}(${index});`,
  ).join("\n");

test("counts code repeated across files, including a game-client copy that differs only by its Tailwind prefix", () => {
  const shared = `${statements("shared", 13)}\n  return <div className="flex gap-2" />;`;

  const counts = duplicatedWindowCounts({
    "apps/web/src/a.tsx": `import { a } from "a";\n${shared}`,
    "apps/game-client/src/b.tsx": `import { b } from "b";\n${shared.replace('"flex gap-2"', '"ll:flex ll:gap-2"')}`,
    "apps/web/src/c.tsx": `${statements("own", 13)}\n${statements("own", 13)}`,
  });

  expect(counts).toEqual({
    "apps/web/src/a.tsx": 3,
    "apps/game-client/src/b.tsx": 3,
  });
});
