import { mkdir, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PgliteClient } from "@effect/sql-pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { Effect, Layer, ManagedRuntime } from "effect";

type MigratedPgliteOptions = PgliteClient.PgliteClientConfig.Create & {
  readonly migrationsFolder: string;
};

const imageDirectory = fileURLToPath(
  new URL("../node_modules/.cache/migrated-pglite/", import.meta.url),
);

const createImage = async (
  migrations: ReturnType<typeof readMigrationFiles>,
  options: PgliteClient.PgliteClientConfig.Create,
) => {
  const runtime = ManagedRuntime.make(PgliteClient.layer(options));

  try {
    const client = await runtime.runPromise(PgliteClient.PgliteClient);

    for (const migration of migrations) {
      await client.pglite.exec(migration.sql.join("\n"));
    }

    return await runtime.runPromise(client.dumpDataDir("none"));
  } finally {
    await runtime.dispose();
  }
};

const loadImage = async ({
  migrationsFolder,
  ...options
}: MigratedPgliteOptions) => {
  const migrations = readMigrationFiles({ migrationsFolder });

  const imageName = new Bun.CryptoHasher("sha256")
    .update(import.meta.resolve("@effect/sql-pglite"))
    .update(await Bun.file(import.meta.path).text())
    .update(JSON.stringify(Object.keys(options.extensions ?? {})))
    .update(JSON.stringify(migrations))
    .digest("hex");

  const imagePath = `${imageDirectory}${imageName}`;
  const image = Bun.file(imagePath);

  if (await image.exists()) return new Blob([await image.arrayBuffer()]);

  const created = await createImage(migrations, options);
  const pendingPath = `${imagePath}.${crypto.randomUUID()}`;
  await mkdir(imageDirectory, { recursive: true });
  await Bun.write(pendingPath, created);
  await rename(pendingPath, imagePath);

  return created;
};

const images = new Map<string, Promise<Blob>>();

export const loadMigratedPglite = (options: MigratedPgliteOptions) => {
  const image = images.get(options.migrationsFolder) ?? loadImage(options);
  images.set(options.migrationsFolder, image);

  return image;
};

export const migratedPgliteLayer = ({
  migrationsFolder,
  ...options
}: MigratedPgliteOptions) =>
  Layer.unwrap(
    Effect.map(
      Effect.promise(() =>
        loadMigratedPglite({ migrationsFolder, ...options }),
      ),
      (loadDataDir) => PgliteClient.layer({ ...options, loadDataDir }),
    ),
  );
