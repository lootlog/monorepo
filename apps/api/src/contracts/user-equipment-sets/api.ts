import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import { SuccessResponse } from "#src/contracts/shared";
import {
  CreateUserEquipmentSetRequest,
  UpdateUserEquipmentSetRequest,
  UserEquipmentSetParams,
  UserEquipmentSetResponse,
  UserEquipmentSetsResponse,
} from "./schemas.js";

export class UserEquipmentSetsGroup extends HttpApiGroup.make(
  "user-equipment-sets",
).add(
  HttpApiEndpoint.get("getEquipmentSets", "/users/@me/equipment-sets", {
    success: UserEquipmentSetsResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getEquipmentSets")
    .annotate(OpenApi.Summary, "Get saved equipment sets")
    .annotate(
      OpenApi.Description,
      "List the authenticated user's saved wiki equipment sets, own characters and opponents, oldest first",
    ),
  HttpApiEndpoint.post("createEquipmentSet", "/users/@me/equipment-sets", {
    payload: CreateUserEquipmentSetRequest,
    success: UserEquipmentSetResponse.pipe(HttpApiSchema.status(201)),
    error: HttpErrorResponse.pipe(HttpApiSchema.status(409)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createEquipmentSet")
    .annotate(OpenApi.Summary, "Save equipment set")
    .annotate(
      OpenApi.Description,
      "Save a wiki equipment set for the authenticated user; fails with 409 once the user has reached the equipment set limit",
    ),
  HttpApiEndpoint.patch(
    "updateEquipmentSet",
    "/users/@me/equipment-sets/:setId",
    {
      params: UserEquipmentSetParams,
      payload: UpdateUserEquipmentSetRequest,
      success: UserEquipmentSetResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateEquipmentSet")
    .annotate(OpenApi.Summary, "Update saved equipment set")
    .annotate(
      OpenApi.Description,
      "Rename a saved equipment set or overwrite its contents",
    ),
  HttpApiEndpoint.delete(
    "deleteEquipmentSet",
    "/users/@me/equipment-sets/:setId",
    {
      params: UserEquipmentSetParams,
      success: SuccessResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteEquipmentSet")
    .annotate(OpenApi.Summary, "Delete saved equipment set"),
) {}
