import { Effect } from "effect";
import { Redis } from "effect/persistence";

export const redisCommandCalls = (command: string) =>
  Effect.flatMap(Redis.Redis, (redis) =>
    redis.send<string>("INFO", "commandstats"),
  ).pipe(
    Effect.map((stats) =>
      Number(
        new RegExp(`^cmdstat_${command}:calls=(\\d+)`, "mu").exec(stats)?.[1] ??
          0,
      ),
    ),
  );
