import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  type MembersIdentity,
  membersOperation,
  type MembersOperationError,
  MembersData,
  MemberRefreshJobData,
  MemberReadData,
} from "#src/members/members-data";
import { AccessRequirement } from "@lootlog/domain/access-policy";

import {
  pathString,
  statusCodeResponse,
} from "#src/shared/http/handler-response";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Context, Effect, Schema } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { applicationErrorResponse } from "#src/http-api/application-error-response";
import {
  type ReauthenticationRequired,
  reauthenticationRequiredResponse,
} from "@lootlog/protocol/http/errors";
import {
  MemberBoundary,
  MemberRefreshJobBoundary,
} from "#src/members/member-response.schema";
import { decodeDomainJson } from "../../domain-json.schema.js";
import {
  Capability,
  type Capability as PermissionValue,
} from "@lootlog/schema/permissions";
import { LootlogApi } from "../../lootlog-api.js";
import {
  MemberReferencesResponse,
  MemberSummariesResponse,
  NullableMemberRefreshJobResponse,
  NullableMemberResponse,
  MemberLootlogConfigSummaryResponse,
} from "#src/contracts/members/schemas";

export type MembersGuildAccess = MembersIdentity & {
  readonly guildId: string;
  readonly permissions: ReadonlyArray<PermissionValue>;
};

export class MembersAccessDenied extends TaggedErrorClass<
  MembersAccessDenied,
  { readonly brand: unique symbol }
>()("MembersAccessDenied", {
  status: Schema.Literals([401, 403]),
  code: Schema.String,
}) {}

export class MembersNotFound extends TaggedErrorClass<
  MembersNotFound,
  { readonly brand: unique symbol }
>()("MembersNotFound", { status: Schema.Literal(404), code: Schema.String }) {}

type AccessFailure =
  | MembersAccessDenied
  | MembersNotFound
  | ReauthenticationRequired;

export class MembersAuthorization extends Context.Service<
  MembersAuthorization,
  {
    readonly identity: Effect.Effect<
      MembersIdentity,
      MembersAccessDenied,
      ForwardAuthIdentity
    >;
    readonly requireGuild: (options: {
      readonly guildId: string;
      readonly anyOf: ReadonlyArray<PermissionValue>;
    }) => Effect.Effect<MembersGuildAccess, AccessFailure, ForwardAuthIdentity>;
  }
>()("@lootlog/api/http-api/members/authorization") {}

const identity = Effect.flatMap(
  MembersAuthorization,
  (service) => service.identity,
);

const requireGuild = (guildId: string, anyOf: ReadonlyArray<PermissionValue>) =>
  Effect.flatMap(MembersAuthorization, (service) =>
    service.requireGuild({ guildId, anyOf }),
  );

const data = <A, E>(
  operation: (service: MembersData["Service"]) => Effect.Effect<A, E>,
) => Effect.flatMap(MembersData, operation);

const readData = <A>(
  operation: (
    service: MemberReadData["Service"],
  ) => Effect.Effect<A, MembersOperationError>,
) => Effect.flatMap(MemberReadData, operation);

const refreshJobData = <A>(
  operation: (
    service: MemberRefreshJobData["Service"],
  ) => Effect.Effect<A, MembersOperationError>,
) => Effect.flatMap(MemberRefreshJobData, operation);

const decode = <A, I, R>(schema: Schema.Codec<A, I, R>, value: unknown) =>
  Schema.decodeUnknownEffect(schema)(value).pipe(membersOperation);

type MembersFailure =
  | MembersAccessDenied
  | MembersNotFound
  | MembersOperationError
  | ReauthenticationRequired;

const toMembersHttpResponse = <A, R>(
  effect: Effect.Effect<A, MembersFailure, R>,
) =>
  Effect.catchTags(effect, {
    MembersAccessDenied: statusCodeResponse,
    MembersNotFound: statusCodeResponse,
    ReauthenticationRequired: reauthenticationRequiredResponse,
    MembersOperationError: ({ cause }) => applicationErrorResponse(cause),
  });

export const getCurrentMember = Effect.fn("getCurrentMember")(function* (
  guildId: string,
  refresh = false,
) {
  const current = yield* identity;

  const value = yield* data((service) =>
    service.getMe(current, guildId, refresh),
  );

  return yield* decodeDomainJson(NullableMemberResponse, value).pipe(
    membersOperation,
  );
});

export const refreshGuildMember = Effect.fn("refreshGuildMember")(function* (
  guildId: string,
  discordId: string,
) {
  const access = yield* requireGuild(guildId, AccessRequirement.ADMINISTER);

  const value = yield* data((service) =>
    service.refreshMember(access.guildId, discordId),
  );

  return yield* decodeDomainJson(NullableMemberResponse, value).pipe(
    membersOperation,
  );
});

export const deactivateGuildMember = Effect.fn("deactivateGuildMember")(
  function* (guildId: string, discordId: string) {
    const access = yield* requireGuild(guildId, AccessRequirement.ADMINISTER);

    const value = yield* data((service) =>
      service.deactivateMember(access.guildId, discordId),
    );

    return yield* decode(MemberBoundary, value);
  },
);

export const MembersHandlers = HttpApiBuilder.group(
  LootlogApi,
  "members",
  (handlers) =>
    handlers
      .handle("getCurrentMember", ({ params }) =>
        toMembersHttpResponse(getCurrentMember(params.guildId)),
      )
      .handle("refreshCurrentMember", ({ params }) =>
        toMembersHttpResponse(getCurrentMember(params.guildId, true)),
      )
      .handle("refreshMember", ({ params }) =>
        toMembersHttpResponse(
          Effect.flatMap(pathString(params.guildId, "guildId"), (guildId) =>
            refreshGuildMember(guildId, params.discordId),
          ),
        ),
      )
      .handle("deactivateMember", ({ params }) =>
        toMembersHttpResponse(
          Effect.flatMap(pathString(params.guildId, "guildId"), (guildId) =>
            deactivateGuildMember(guildId, params.discordId),
          ),
        ),
      )
      .handle("getMemberLootlogConfigSummary", ({ params }) =>
        toMembersHttpResponse(
          Effect.gen(function* () {
            const guildId = yield* pathString(params.guildId, "guildId");

            const access = yield* requireGuild(
              guildId,
              AccessRequirement.ADMINISTER,
            );

            const value = yield* readData((service) =>
              service.getLootlogConfigSummary(access.guildId, params.discordId),
            );

            return yield* decode(MemberLootlogConfigSummaryResponse, value);
          }),
        ),
      )
      .handle("getGuildMembers", ({ params, query }) =>
        toMembersHttpResponse(
          Effect.gen(function* () {
            const guildId = yield* pathString(params.guildId, "guildId");

            const access = yield* requireGuild(guildId, [
              Capability.LOOTLOG_ACCESS,
            ]);

            if (query.includeInactive === true) {
              yield* requireGuild(guildId, AccessRequirement.ADMINISTER);
            }

            const value = yield* readData((service) =>
              service.getGuildMembers(
                access.guildId,
                query.includeInactive === true,
              ),
            );

            return yield* decode(Schema.Array(MemberBoundary), value);
          }),
        ),
      )
      .handle("getGuildMemberReferences", ({ params, query }) =>
        toMembersHttpResponse(
          Effect.gen(function* () {
            const guildId = yield* pathString(params.guildId, "guildId");

            const access = yield* requireGuild(guildId, [
              Capability.LOOTLOG_ACCESS,
            ]);

            const value = yield* readData((service) =>
              service.getGuildMemberReferences(
                access.guildId,
                query.includeInactive === true,
              ),
            );

            return yield* decode(MemberReferencesResponse, value);
          }),
        ),
      )
      .handle("getGuildMembersSummary", ({ params }) =>
        toMembersHttpResponse(
          Effect.gen(function* () {
            const guildId = yield* pathString(params.guildId, "guildId");

            const access = yield* requireGuild(guildId, [
              Capability.LOOTLOG_ACCESS,
            ]);

            const value = yield* readData((service) =>
              service.getGuildMembersSummary(access.guildId),
            );

            return yield* decode(MemberSummariesResponse, value);
          }),
        ),
      )
      .handle("refreshAllMembers", ({ params }) =>
        toMembersHttpResponse(
          Effect.gen(function* () {
            const guildId = yield* pathString(params.guildId, "guildId");

            const access = yield* requireGuild(
              guildId,
              AccessRequirement.ADMINISTER,
            );

            const value = yield* data((service) =>
              service.refreshAllMembers(access.guildId, access.discordId),
            );

            return yield* decode(MemberRefreshJobBoundary, value);
          }),
        ),
      )
      .handle("getLatestRefreshJob", ({ params }) =>
        toMembersHttpResponse(
          Effect.gen(function* () {
            const guildId = yield* pathString(params.guildId, "guildId");

            const access = yield* requireGuild(
              guildId,
              AccessRequirement.ADMINISTER,
            );

            const value = yield* refreshJobData((service) =>
              service.getLatestRefreshJob(access.guildId),
            );

            return yield* decodeDomainJson(
              NullableMemberRefreshJobResponse,
              value,
            ).pipe(membersOperation);
          }),
        ),
      )
      .handle("getRefreshJobStatus", ({ params }) =>
        toMembersHttpResponse(
          Effect.gen(function* () {
            const guildId = yield* pathString(params.guildId, "guildId");

            const access = yield* requireGuild(
              guildId,
              AccessRequirement.ADMINISTER,
            );

            const value = yield* refreshJobData((service) =>
              service.getRefreshJobStatus(access.guildId, params.jobId),
            );

            return yield* decode(MemberRefreshJobBoundary, value);
          }),
        ),
      ),
);
