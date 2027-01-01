import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Effect, Schema } from "effect";

export type GuildWorkspaceIdentity = {
  readonly userId: string;
  readonly discordId: string;
};

export class GuildWorkspaceOperationError extends TaggedErrorClass<
  GuildWorkspaceOperationError,
  { readonly brand: unique symbol }
>()("GuildWorkspaceOperationError", { cause: Schema.Defect() }) {}

export const workspaceOperation = Effect.mapError(
  (cause: unknown) => new GuildWorkspaceOperationError({ cause }),
);
