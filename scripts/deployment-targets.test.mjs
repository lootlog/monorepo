import { describe, expect, test } from "bun:test";
import {
  createDeploymentPlan,
  loadDeploymentTargets,
} from "./deployment-targets.mjs";

describe("deployment targets", () => {
  test("development selects affected targets enabled for dev", async () => {
    const plan = await createDeploymentPlan({
      mode: "dev",
      affectedPackages: ["@lootlog/api", "@lootlog/game-client"],
    });

    expect(plan.targets.map(({ id }) => id)).toEqual(["api", "game-client"]);
  });

  test("development redeploys enabled targets after pipeline changes", async () => {
    const expectedTargetIds = (await loadDeploymentTargets())
      .filter(({ development }) => development !== false)
      .map(({ id }) => id);

    for (const changedFile of [
      ".github/workflows/dev-deploy.yml",
      "scripts/deployment-targets.mjs",
      "scripts/deployment-input.ts",
      "scripts/development-deployment-base.mjs",
    ]) {
      const plan = await createDeploymentPlan({
        mode: "dev",
        affectedPackages: [],
        changedFiles: [changedFile],
      });

      expect(plan.targets.map(({ id }) => id)).toEqual(expectedTargetIds);
    }
  });

  test("CI rebuilds images only when packaging inputs change", async () => {
    const sourcePlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [
        "@lootlog/activity",
        "@lootlog/api",
        "@lootlog/database",
        "@lootlog/web",
      ],
      changedFiles: ["apps/api/src/main.ts"],
    });

    expect(sourcePlan.dockerTargets).toEqual([]);
    expect(sourcePlan.integrationPackages).toEqual([
      "@lootlog/activity",
      "@lootlog/api",
      "@lootlog/database",
    ]);
    expect(
      sourcePlan.integrationShards.flatMap(({ filters }) => filters).sort(),
    ).toEqual(sourcePlan.integrationPackages);

    const manifestPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: ["@lootlog/api"],
      changedFiles: ["apps/api/package.json"],
    });

    expect(manifestPlan.dockerTargets.map(({ id }) => id)).toEqual(["api"]);

    const rootPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [],
      changedFiles: [".github/deployment-targets.json"],
    });

    expect(rootPlan.dockerTargets).toHaveLength(10);
  });

  test("CI runs every check of an affected package once, splitting heavy suites into test shards", async () => {
    const isolatedPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: ["@lootlog/web"],
      changedFiles: ["apps/web/src/main.tsx"],
    });

    expect(isolatedPlan.workspaceShards).toEqual([
      {
        id: "web",
        filters: ["@lootlog/web"],
        tasks: ["lint", "typecheck", "doctor", "test:e2e", "build"],
      },
      { id: "web-test", filters: ["@lootlog/web"], tasks: ["test"] },
    ]);

    const sharedPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [
        "@lootlog/domain",
        "@lootlog/game-client",
        "@lootlog/wiki",
      ],
      changedFiles: ["packages/domain/src/index.ts"],
    });

    expect(sharedPlan.workspaceShards.map(({ id }) => id)).toEqual([
      "game-client",
      "game-client-test-1-of-2",
      "game-client-test-2-of-2",
      "wiki",
      "other",
    ]);

    expect(
      sharedPlan.workspaceShards.flatMap(({ testShard }) => testShard ?? []),
    ).toEqual(["1/2", "2/2"]);

    expect(sharedPlan.workspaceShards.at(-2)).toEqual({
      id: "wiki",
      filters: ["@lootlog/wiki"],
      tasks: ["lint", "typecheck", "doctor", "test:e2e", "build", "test"],
    });

    expect(sharedPlan.workspaceShards.at(-1)).toEqual({
      id: "other",
      filters: [
        "!@lootlog/api",
        "!@lootlog/game-client",
        "!@lootlog/web",
        "!@lootlog/wiki",
      ],
      tasks: ["lint", "typecheck", "doctor", "test:e2e", "build", "test"],
    });

    const apiPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: ["@lootlog/api"],
      changedFiles: ["apps/api/src/main.ts"],
    });

    expect(apiPlan.workspaceShards.at(-1)).toEqual({
      id: "api-test",
      filters: ["@lootlog/api"],
      tasks: ["test"],
    });
  });

  test("CI maps shared and target-specific Docker inputs", async () => {
    const backendPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [],
      changedFiles: ["docker/backend.Dockerfile"],
    });

    expect(backendPlan.dockerTargets.map(({ id }) => id)).toEqual([
      "activity",
      "api",
      "auth",
      "battlelog-service",
      "catalog",
      "discord-bot",
      "gateway",
      "search",
    ]);

    const developerPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [],
      changedFiles: ["docker/developer.Dockerfile"],
    });

    expect(developerPlan.dockerTargets.map(({ id }) => id)).toEqual([
      "admin",
      "developer",
    ]);

    const patchPlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [],
      changedFiles: ["patches/drizzle-orm.patch"],
    });

    expect(patchPlan.dockerTargets).toHaveLength(10);

    const prunePlan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [],
      changedFiles: ["docker/prune-production-dependencies.sh"],
    });

    expect(prunePlan.dockerTargets).toHaveLength(10);
  });

  test("CI rebuilds affected images for workspace manifest changes", async () => {
    const plan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: ["@lootlog/api", "@lootlog/auth", "@lootlog/schema"],
      changedFiles: ["packages/schema/package.json"],
    });

    expect(plan.dockerTargets.map(({ id }) => id)).toEqual(["api", "auth"]);
  });

  test("development deploys images after shared Dockerfile changes", async () => {
    const backendPlan = await createDeploymentPlan({
      mode: "dev",
      affectedPackages: [],
      changedFiles: ["docker/backend.Dockerfile"],
    });

    expect(backendPlan.targets.map(({ id }) => id)).toEqual([
      "activity",
      "api",
      "auth",
      "battlelog-service",
      "catalog",
      "discord-bot",
      "gateway",
      "search",
    ]);

    const developerPlan = await createDeploymentPlan({
      mode: "dev",
      affectedPackages: [],
      changedFiles: ["docker/developer.Dockerfile"],
    });

    expect(developerPlan.targets.map(({ id }) => id)).toEqual(["developer"]);
  });

  test("release selection fails closed", async () => {
    await expect(
      createDeploymentPlan({ mode: "release", targets: ["web", "unknown"] }),
    ).rejects.toThrow("Unknown deployment target: unknown");
    await expect(
      createDeploymentPlan({ mode: "release", targets: [] }),
    ).rejects.toThrow("Select at least one deployment target");
  });

  test("release deploys exactly the checked targets", async () => {
    const plan = await createDeploymentPlan({
      mode: "release",
      targets: ["web", "gateway", "game-client"],
    });

    expect(plan.targets.map(({ id }) => id)).toEqual([
      "gateway",
      "web",
      "game-client",
    ]);
  });

  test("every deployment target can be checked in the Release workflow", async () => {
    const workflow = Bun.YAML.parse(
      await Bun.file(
        new URL("../.github/workflows/release.yml", import.meta.url),
      ).text(),
    );

    const inputs = workflow.on.workflow_dispatch.inputs;
    const targets = await loadDeploymentTargets();

    for (const { id } of targets) expect(inputs[id]?.type).toBe("boolean");
  });

  test("release requires an explicit Auth migration confirmation", async () => {
    await expect(
      createDeploymentPlan({ mode: "release", targets: ["auth"] }),
    ).rejects.toThrow("Auth migration confirmation is required");
    await expect(
      createDeploymentPlan({
        mode: "release",
        targets: ["all"],
        authMigrationConfirmed: false,
      }),
    ).rejects.toThrow("Auth migration confirmation is required");

    const plan = await createDeploymentPlan({
      mode: "release",
      targets: ["auth"],
      authMigrationConfirmed: true,
    });

    expect(plan.targets.map(({ id }) => id)).toEqual(["auth"]);
  });

  test("rollback exposes only targets changed by the last deployment", async () => {
    const unchanged = {
      kind: "docker",
      image: "registry/activity",
      reference: "registry/activity:sha-old",
      sourceSha: "old",
    };

    const plan = await createDeploymentPlan({
      mode: "rollback",
      currentState: {
        schemaVersion: 1,
        targets: {
          activity: unchanged,
          api: {
            kind: "docker",
            image: "registry/api",
            reference: "registry/api:sha-new",
            sourceSha: "new",
          },
        },
      },
      previousState: {
        schemaVersion: 1,
        targets: {
          activity: unchanged,
          api: {
            kind: "docker",
            image: "registry/api",
            reference: "registry/api:sha-old",
            sourceSha: "old",
          },
        },
      },
    });

    expect(plan.targets).toEqual([
      {
        id: "api",
        current: {
          kind: "docker",
          image: "registry/api",
          reference: "registry/api:sha-new",
          sourceSha: "new",
        },
        previous: {
          kind: "docker",
          image: "registry/api",
          reference: "registry/api:sha-old",
          sourceSha: "old",
        },
      },
    ]);
  });

  test("rollback fails closed for unknown or unrestorable targets", async () => {
    await expect(
      createDeploymentPlan({
        mode: "rollback",
        currentState: { schemaVersion: 1, targets: "api" },
        previousState: { schemaVersion: 1, targets: {} },
      }),
    ).rejects.toThrow("Current production state has an unsupported schema");

    await expect(
      createDeploymentPlan({
        mode: "rollback",
        currentState: {
          schemaVersion: 1,
          targets: {
            api: { kind: "docker", image: "registry/api", reference: 42 },
          },
        },
        previousState: { schemaVersion: 1, targets: {} },
      }),
    ).rejects.toThrow("Current state is incomplete for target: api");

    await expect(
      createDeploymentPlan({
        mode: "rollback",
        currentState: {
          schemaVersion: 1,
          targets: { unknown: { kind: "docker" } },
        },
        previousState: { schemaVersion: 1, targets: {} },
      }),
    ).rejects.toThrow("Current state contains unknown target: unknown");

    await expect(
      createDeploymentPlan({
        mode: "rollback",
        currentState: {
          schemaVersion: 1,
          targets: {
            api: {
              kind: "docker",
              image: "registry/api",
              reference: "registry/api:sha-new",
            },
          },
        },
        previousState: { schemaVersion: 1, targets: {} },
      }),
    ).rejects.toThrow("Previous production state does not contain target: api");
  });
});

test("HTTP contract and public SDK changes trigger generated-client verification", async () => {
  for (const producer of [
    "@lootlog/gateway",
    "@lootlog/discord-bot",
    "@lootlog/sdk",
    "@lootlog/game-client-api",
  ]) {
    const plan = await createDeploymentPlan({
      mode: "ci",
      affectedPackages: [producer],
      changedFiles: [],
    });

    expect(plan.runClientCheck).toBe(true);
  }
});
