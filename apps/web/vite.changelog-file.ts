import type { ChangelogItem } from "@lootlog/changelog/changelog";
import { runnerImport, type Plugin } from "vite";

const CHANGELOG_FILE_NAME = "changelog.json";

const CHANGELOG_MODULE = "@lootlog/changelog/entries";

type ChangelogModule = { CHANGELOG: ChangelogItem[] };

export const changelogFile = (): Plugin => ({
  name: "lootlog:changelog-file",
  configureServer(server) {
    server.middlewares.use(`/${CHANGELOG_FILE_NAME}`, (_request, response) => {
      void server
        .ssrLoadModule(CHANGELOG_MODULE)
        .then((module: ChangelogModule) => {
          response.setHeader("Access-Control-Allow-Origin", "*");
          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify(module.CHANGELOG));
        });
    });
  },
  async generateBundle() {
    const { module } = await runnerImport<ChangelogModule>(CHANGELOG_MODULE, {
      root: import.meta.dirname,
      configFile: false,
    });

    this.emitFile({
      type: "asset",
      fileName: CHANGELOG_FILE_NAME,
      source: JSON.stringify(module.CHANGELOG),
    });
  },
});
