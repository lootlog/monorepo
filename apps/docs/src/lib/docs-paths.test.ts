import { describe, expect, it } from "vitest";
import { docsPaths, docsMarkdownPaths } from "./docs-paths";

describe("prerendered documentation paths", () => {
  it("serves guides directly under the docs origin and the root guide as index.md", () => {
    expect(docsPaths).toContain("/");
    expect(docsPaths).toContain("/discord");
    expect(docsMarkdownPaths).toContain("/index.md");
    expect(docsMarkdownPaths).toContain("/discord.md");
  });
});
