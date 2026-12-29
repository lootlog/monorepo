import "../apps/api/test/bun.infrastructure-guard";
import "../apps/api/test/bun.e2e.setup";
import { expect, test } from "bun:test";
import { startHeroSearchApi } from "../apps/api/test/live-hero-search";
import { startHeroSearchGateway } from "../apps/gateway/test/live-hero-search";

test("a game search reaches a teammate on Web through the API, RabbitMQ and gateway", async () => {
  await startHeroSearchApi(async ({ url, rpcUrl, amqpUri }) => {
    await startHeroSearchGateway(amqpUri, rpcUrl, async (gateway) => {
      const web = Bun.spawn(
        ["bunx", "vitest", "run", "--config", "vitest.hero-search.config.ts"],
        {
          cwd: new URL("../apps/web/", import.meta.url).pathname,
          env: {
            ...process.env,
            HERO_SEARCH_API_URL: url,
            VITE_GATEWAY_URL: gateway.url,
          },
          stdout: "inherit",
          stderr: "inherit",
        },
      );

      expect(await web.exited).toBe(0);
    });
  });
}, 180_000);
