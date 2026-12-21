import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { UserFeedQuery, UserFeedResponse } from "./feed-schemas.js";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import { UserLimits } from "@lootlog/schema/plans";
import { UserFeaturesResponse } from "@lootlog/schema/platform-features";
import {
  AccountDeletionAccepted,
  CurrentOrganizationsResponse,
  UserPreferencesResponse,
  UpdateUserPreferencesRequest,
} from "./schemas.js";
import {
  GameClientBootstrapQuery,
  GameClientBootstrapResponse,
} from "./game-client-bootstrap-schemas.js";

export class UsersGroup extends apiGroup("users")
  .add(
    HttpApiEndpoint.get("getUserFeed", "/users/@me/feed", {
      query: UserFeedQuery,
      success: UserFeedResponse,
    }).annotate(
      OpenApi.Summary,
      "Get recent activity across accessible Organizations",
    ),
    HttpApiEndpoint.delete("deleteAccount", "/users/@me", {
      success: AccountDeletionAccepted.pipe(HttpApiSchema.status(202)),
      error: httpErrors(503),
    })
      .annotate(OpenApi.Summary, "Delete user account")
      .annotate(
        OpenApi.Description,
        "Deletes the account and its personal data. Member kill statistics in compressed history are removed by a background job off peak.",
      ),
    HttpApiEndpoint.get("getUserPreferences", "/users/@me/preferences", {
      success: UserPreferencesResponse,
    }).annotate(OpenApi.Summary, "Get user preferences"),
    HttpApiEndpoint.patch("updateUserPreferences", "/users/@me/preferences", {
      payload: UpdateUserPreferencesRequest,
      success: UserPreferencesResponse,
      error: httpErrors(404),
    }).annotate(OpenApi.Summary, "Update user preferences"),
    HttpApiEndpoint.get("getUserLimits", "/users/@me/limits", {
      success: UserLimits,
    })
      .annotate(OpenApi.Summary, "Get user limits")
      .annotate(
        OpenApi.Description,
        "Return how many personal notification rules, watched items, custom themes and active API keys the authenticated user may hold.",
      ),
    HttpApiEndpoint.get("getUserFeatures", "/users/@me/features", {
      success: UserFeaturesResponse,
    })
      .annotate(OpenApi.Summary, "Get the features available to the user")
      .annotate(
        OpenApi.Description,
        "Lists the switchable platform features the authenticated user may use. A feature that is switched off is listed only for platform administrators, and its endpoints answer 404 to everyone else.",
      ),
    HttpApiEndpoint.get("getCurrentUserGuilds", "/users/@me/guilds", {
      success: CurrentOrganizationsResponse,
    })
      .annotate(OpenApi.Summary, "Get current user guilds")
      .annotate(
        OpenApi.Description,
        "Retrieve the authenticated user's Discord guilds that also exist in Lootlog, together with Lootlog access status. The Discord guild list is cached for up to 15 minutes.",
      ),
    HttpApiEndpoint.post(
      "refreshCurrentUserGuilds",
      "/users/@me/guilds/refresh",
      { success: CurrentOrganizationsResponse },
    )
      .annotate(OpenApi.Summary, "Refresh current user guilds")
      .annotate(
        OpenApi.Description,
        "Fetch the authenticated user's Discord guilds from Discord again instead of the cached list, and return them like GET /users/@me/guilds",
      ),
    HttpApiEndpoint.get(
      "getCurrentUserAccessibleGuilds",
      "/users/@me/guilds/accessible",
      { success: CurrentOrganizationsResponse },
    )
      .annotate(OpenApi.Summary, "Get accessible current user guilds")
      .annotate(
        OpenApi.Description,
        "Retrieve the authenticated user's Lootlog guilds where cached member data indicates access",
      ),
    HttpApiEndpoint.get(
      "getGameClientBootstrap",
      "/users/@me/game-client/bootstrap",
      { query: GameClientBootstrapQuery, success: GameClientBootstrapResponse },
    )
      .annotate(OpenApi.Summary, "Get the game client startup data")
      .annotate(
        OpenApi.Description,
        "Return in one request what the game client reads at startup: accessible guilds, user preferences, the Lootlog configuration of the game account, its settings documents and the timer documents of every accessible guild. Each part applies the access policy of its own endpoint; a part that could not be read is null and must be read from that endpoint.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
