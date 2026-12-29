import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import { SuccessResponse } from "#src/contracts/shared";
import {
  CreateUserThemeRequest,
  InteractiveThemeResponse,
  UpdateInteractiveThemeRequest,
  SharedUserThemeParams,
  SharedUserThemeResponse,
  UpdateUserThemeRequest,
  UserThemeParams,
  UserThemeResponse,
  UserThemesResponse,
} from "./schemas.js";

export class UserThemesGroup extends apiGroup("user-themes")
  .add(
    HttpApiEndpoint.get("getInteractiveTheme", "/users/@me/interactive-theme", {
      success: InteractiveThemeResponse,
    }).annotate(OpenApi.Summary, "Read the current user's interactive theme"),
    HttpApiEndpoint.put(
      "updateInteractiveTheme",
      "/users/@me/interactive-theme",
      {
        payload: UpdateInteractiveThemeRequest,
        success: InteractiveThemeResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Save an available interactive theme"),
    HttpApiEndpoint.get("getThemes", "/users/@me/themes", {
      success: UserThemesResponse,
    }).annotate(OpenApi.Summary, "Get user themes"),
    HttpApiEndpoint.post("createTheme", "/users/@me/themes", {
      payload: CreateUserThemeRequest,
      success: UserThemeResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(409),
    })
      .annotate(OpenApi.Summary, "Create user theme")
      .annotate(
        OpenApi.Description,
        "Create a web theme for the authenticated user; fails with 409 once the user has reached the theme limit",
      ),
    HttpApiEndpoint.get("getTheme", "/users/@me/themes/:themeId", {
      params: UserThemeParams,
      success: UserThemeResponse,
      error: httpErrors(404),
    }).annotate(OpenApi.Summary, "Get user theme"),
    HttpApiEndpoint.patch("updateTheme", "/users/@me/themes/:themeId", {
      params: UserThemeParams,
      payload: UpdateUserThemeRequest,
      success: UserThemeResponse,
      error: httpErrors(404),
    }).annotate(OpenApi.Summary, "Update user theme"),
    HttpApiEndpoint.delete("deleteTheme", "/users/@me/themes/:themeId", {
      params: UserThemeParams,
      success: SuccessResponse,
      error: httpErrors(404),
    })
      .annotate(OpenApi.Summary, "Delete user theme")
      .annotate(
        OpenApi.Description,
        "Delete one of the user's themes; a user who had it selected falls back to its base theme",
      ),
    HttpApiEndpoint.post("shareTheme", "/users/@me/themes/:themeId/share", {
      params: UserThemeParams,
      success: UserThemeResponse,
      error: httpErrors(404),
    })
      .annotate(OpenApi.Summary, "Share user theme")
      .annotate(
        OpenApi.Description,
        "Create a share link token for the theme, or return the existing one",
      ),
    HttpApiEndpoint.delete("unshareTheme", "/users/@me/themes/:themeId/share", {
      params: UserThemeParams,
      success: UserThemeResponse,
      error: httpErrors(404),
    }).annotate(OpenApi.Summary, "Stop sharing user theme"),
  )
  .middleware(BearerSecurityMiddleware)
  .add(
    HttpApiEndpoint.get("getSharedTheme", "/public/themes/:shareToken", {
      params: SharedUserThemeParams,
      success: SharedUserThemeResponse,
      error: httpErrors(404),
    })
      .annotate(OpenApi.Summary, "Get shared theme")
      .annotate(
        OpenApi.Description,
        "Read a theme shared by link; the response names no author",
      ),
  ) {}
