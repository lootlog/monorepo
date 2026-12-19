import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Effect, Schema } from "effect";

export type OrganizationWorkspaceIdentity = {
  readonly userId: string;
  readonly discordId: string;
};

export class OrganizationWorkspaceOperationError extends TaggedErrorClass<
  OrganizationWorkspaceOperationError,
  { readonly brand: unique symbol }
>()("OrganizationWorkspaceOperationError", { cause: Schema.Defect() }) {}

export const workspaceOperation = Effect.mapError(
  (cause: unknown) => new OrganizationWorkspaceOperationError({ cause }),
);
