import { expect, test } from "bun:test";
import { getPortalEnvironment } from "./environment";

test("only the production portal host reaches production services", () => {
  expect(getPortalEnvironment("developer.lootlog.pl")).toBe("production");
  expect(getPortalEnvironment("dev-developer.lootlog.pl")).toBe("development");
  expect(getPortalEnvironment("preview.example.com")).toBe("development");
});
