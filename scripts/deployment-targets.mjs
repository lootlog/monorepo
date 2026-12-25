import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { isObject, isString } from "./deployment-input.ts";

const catalogPath = fileURLToPath(
  new URL("../.github/deployment-targets.json", import.meta.url),
);

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const readWorkspaceManifests = async () => {
  const manifests = [];

  for await (const path of new Bun.Glob("{apps,packages}/*/package.json").scan(
    repositoryRoot,
  )) {
    manifests.push(await Bun.file(`${repositoryRoot}/${path}`).json());
  }

  return manifests;
};

const packagesWithScript = (manifests, scripts) =>
  new Set(
    manifests
      .filter((manifest) =>
        scripts.some((script) => manifest.scripts?.[script] !== undefined),
      )
      .map((manifest) => manifest.name),
  );

const isolatedWorkspaceTestShards = new Map([
  ["@lootlog/api", 1],
  ["@lootlog/game-client", 3],
  ["@lootlog/web", 2],
]);

const isolatedWorkspacePackages = [...isolatedWorkspaceTestShards.keys()];

const frontendWorkspacePackages = [
  "@lootlog/admin",
  "@lootlog/battle-ui",
  "@lootlog/developer",
  "@lootlog/docs",
  "@lootlog/landing",
  "@lootlog/status",
  "@lootlog/ui",
  "@lootlog/wiki",
];

const checkTasks = ["lint", "typecheck", "doctor", "test:e2e", "build"];

const globalDockerInputs = new Set([
  ".github/deployment-targets.json",
  ".dockerignore",
  "docker/prune-production-dependencies.sh",
  "bun.lock",
  "package.json",
  "turbo.json",
]);

const developmentPipelineInputs = new Set([
  ".github/workflows/dev-deploy.yml",
  "scripts/deployment-targets.mjs",
  "scripts/deployment-input.ts",
  "scripts/development-deployment-base.mjs",
]);

const integrationShardPackages = [
  ["@lootlog/battlelog", "@lootlog/auth"],
  ["@lootlog/activity", "@lootlog/catalog", "@lootlog/messaging"],
  ["@lootlog/gateway", "@lootlog/database"],
];

const isWorkspaceManifest = (file) =>
  /^(?:apps|packages)\/[^/]+\/package\.json$/u.test(file);

function createIntegrationShards(packages) {
  const grouped = new Set(integrationShardPackages.flat());

  const shards = [
    ...integrationShardPackages,
    ...packages.flatMap((name) => (grouped.has(name) ? [] : [[name]])),
  ];

  return shards.flatMap((shard) => {
    const filters = shard.filter((name) => packages.includes(name));

    if (filters.length === 0) return [];

    return [
      {
        id: filters.map((name) => name.replace("@lootlog/", "")).join(", "),
        filters,
      },
    ];
  });
}

function createTestShards(name, id, count) {
  if (count === 1) {
    return [{ id: `${id}-test`, filters: [name], tasks: ["test"] }];
  }

  return Array.from({ length: count }, (_, index) => ({
    id: `${id}-test-${index + 1}-of-${count}`,
    filters: [name],
    tasks: ["test"],
    testShard: `${index + 1}/${count}`,
  }));
}

function createSharedShards(packages) {
  const dedicatedPackages = [
    ...isolatedWorkspacePackages,
    ...frontendWorkspacePackages,
  ];

  const tasks = [...checkTasks, "test"];

  const frontendPackages = frontendWorkspacePackages.filter((name) =>
    packages.includes(name),
  );

  const shards = [];

  if (frontendPackages.length > 0) {
    shards.push({ id: "frontends", filters: frontendPackages, tasks });
  }

  if (packages.some((name) => !dedicatedPackages.includes(name))) {
    shards.push({
      id: "other",
      filters: dedicatedPackages.map((name) => `!${name}`),
      tasks,
    });
  }

  return shards;
}

function createWorkspaceShards(packages) {
  const isolatedShards = [...isolatedWorkspaceTestShards].flatMap(
    ([name, count]) => {
      if (!packages.includes(name)) return [];

      const id = name.replace("@lootlog/", "");

      return [
        { id, filters: [name], tasks: checkTasks },
        ...createTestShards(name, id, count),
      ];
    },
  );

  return [...createSharedShards(packages), ...isolatedShards];
}

function validateDockerTarget(target) {
  if (
    !target.dockerfile ||
    !target.image ||
    !target.imageTitle ||
    !target.imageDescription
  ) {
    throw new Error(
      `Docker target ${target.id} needs dockerfile, image and image metadata`,
    );
  }

  if (
    target.installFonts !== undefined &&
    target.installFonts !== true &&
    target.installFonts !== false
  ) {
    throw new Error(`Docker target ${target.id} has invalid installFonts`);
  }
}

function validateCloudflareTarget(target) {
  if (!target.artifactPath || !target.production?.project) {
    throw new Error(
      `Cloudflare target ${target.id} needs artifactPath and production.project`,
    );
  }

  if (target.kind === "worker" && !target.configPath) {
    throw new Error(`Worker target ${target.id} needs configPath`);
  }

  const requiredEnvironmentVariables =
    target.production?.requiredEnvironmentVariables ?? [];

  if (
    !Array.isArray(requiredEnvironmentVariables) ||
    requiredEnvironmentVariables.some(
      (name) => !isString(name) || !/^[A-Z][A-Z0-9_]*$/u.test(name),
    )
  ) {
    throw new Error(
      `Cloudflare target ${target.id} has invalid required environment variables`,
    );
  }
}

export async function loadDeploymentTargets() {
  const targets = await Bun.file(catalogPath).json();
  const ids = new Set();
  const packages = new Set();

  for (const target of targets) {
    if (!target.id || !target.package || !target.directory || !target.kind) {
      throw new Error(
        "Every deployment target needs id, package, directory and kind",
      );
    }

    if (ids.has(target.id))
      throw new Error(`Duplicate target id: ${target.id}`);

    if (packages.has(target.package)) {
      throw new Error(`Duplicate target package: ${target.package}`);
    }

    if (!new Set(["docker", "pages", "worker"]).has(target.kind)) {
      throw new Error(`Unsupported target kind: ${target.kind}`);
    }

    if (target.kind === "docker") validateDockerTarget(target);
    else validateCloudflareTarget(target);
    ids.add(target.id);
    packages.add(target.package);
  }

  return targets;
}

function isDockerPackagingChange(target, changedFiles, affectedPackages) {
  const targetInputChanged = changedFiles.some(
    (file) =>
      globalDockerInputs.has(file) ||
      file.startsWith("patches/") ||
      file === target.dockerfile ||
      file === `${target.directory}/package.json` ||
      file.startsWith(`${target.directory}/scripts/`) ||
      file.startsWith(`${target.directory}/tools/`),
  );

  if (targetInputChanged) return true;

  const workspaceManifestChanged = changedFiles.some(isWorkspaceManifest);

  return workspaceManifestChanged && affectedPackages.has(target.package);
}

function validateProductionState(state, label, targetsById) {
  if (
    state?.schemaVersion !== 1 ||
    !state.targets ||
    !isObject(state.targets) ||
    Array.isArray(state.targets)
  ) {
    throw new Error(`${label} production state has an unsupported schema`);
  }

  for (const [id, deployment] of Object.entries(state.targets)) {
    const target = targetsById.get(id);

    if (!target)
      throw new Error(`${label} state contains unknown target: ${id}`);

    if (deployment?.kind !== target.kind) {
      throw new Error(`${label} state has an invalid kind for target: ${id}`);
    }

    const validDocker =
      deployment.kind === "docker" &&
      isString(deployment.image) &&
      isString(deployment.reference);

    const validCloudflare =
      deployment.kind !== "docker" &&
      isString(deployment.project) &&
      isString(deployment.deploymentId) &&
      (deployment.kind !== "worker" || isString(deployment.configPath));

    if (!validDocker && !validCloudflare) {
      throw new Error(`${label} state is incomplete for target: ${id}`);
    }
  }
}

function createRollbackPlan(input, targets) {
  const targetsById = new Map(targets.map((target) => [target.id, target]));
  validateProductionState(input.currentState, "Current", targetsById);
  validateProductionState(input.previousState, "Previous", targetsById);

  const changedTargets = new Set([
    ...Object.keys(input.currentState.targets),
    ...Object.keys(input.previousState.targets),
  ]);

  const rollbackTargets = targets
    .filter(({ id }) => {
      if (!changedTargets.has(id)) return false;

      return !isDeepStrictEqual(
        input.currentState.targets[id],
        input.previousState.targets[id],
      );
    })
    .map(({ id }) => ({
      id,
      current: input.currentState.targets[id] ?? null,
      previous: input.previousState.targets[id] ?? null,
    }));

  if (rollbackTargets.length === 0) {
    throw new Error("The last production state change has nothing to restore");
  }

  const unrestorable = rollbackTargets.find(
    ({ previous }) => previous === null,
  );

  if (unrestorable) {
    throw new Error(
      `Previous production state does not contain target: ${unrestorable.id}`,
    );
  }

  return { targets: rollbackTargets };
}

export async function createDeploymentPlan(input) {
  const targets = await loadDeploymentTargets();

  if (input.mode === "rollback") return createRollbackPlan(input, targets);

  if (input.mode === "release") {
    const requested = new Set(input.targets ?? []);

    const unknown = [...requested].find(
      (id) => id !== "all" && !targets.some((target) => target.id === id),
    );

    if (unknown) throw new Error(`Unknown deployment target: ${unknown}`);

    const selectedTargets = requested.has("all")
      ? targets
      : targets.filter(({ id }) => requested.has(id));

    if (selectedTargets.length === 0) {
      throw new Error("Select at least one deployment target");
    }

    if (
      selectedTargets.some(({ id }) => id === "auth") &&
      input.authMigrationConfirmed !== true
    ) {
      throw new Error("Auth migration confirmation is required");
    }

    return { targets: selectedTargets };
  }

  const affectedPackages = new Set(input.affectedPackages ?? []);

  if (input.mode === "dev") {
    const changedFiles = input.changedFiles ?? [];

    const pipelineChanged = changedFiles.some((file) =>
      developmentPipelineInputs.has(file),
    );

    return {
      targets: targets.filter(
        (target) =>
          target.development !== false &&
          (input.deployAll === true ||
            pipelineChanged ||
            affectedPackages.has(target.package) ||
            (target.kind === "docker" &&
              isDockerPackagingChange(target, changedFiles, affectedPackages))),
      ),
    };
  }

  if (input.mode === "ci") {
    const manifests = await readWorkspaceManifests();

    const integrationPackages = packagesWithScript(manifests, [
      "test:integration",
    ]);

    const clientProducers = packagesWithScript(manifests, [
      "openapi:generate",
      "client:generate",
    ]);

    clientProducers.add("@lootlog/game-client-api");

    const packages = [...affectedPackages]
      .filter((name) => isString(name) && name.startsWith("@lootlog/"))
      .sort();

    const changedFiles = input.changedFiles ?? [];

    const affectedIntegrationPackages = packages.filter((name) =>
      integrationPackages.has(name),
    );

    return {
      packages,
      workspaceShards: createWorkspaceShards(packages),
      integrationPackages: affectedIntegrationPackages,
      integrationShards: createIntegrationShards(affectedIntegrationPackages),
      runClientCheck: packages.some((name) => clientProducers.has(name)),
      dockerTargets: targets.filter(
        (target) =>
          target.kind === "docker" &&
          isDockerPackagingChange(target, changedFiles, affectedPackages),
      ),
    };
  }

  throw new Error(`Unknown planning mode: ${input.mode}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const serializedInput = process.argv[2] ?? (await Bun.stdin.text());
  const input = JSON.parse(serializedInput || "null");
  process.stdout.write(JSON.stringify(await createDeploymentPlan(input)));
}
