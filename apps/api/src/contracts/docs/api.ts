import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import {
  DocumentResponse,
  DocumentOrganizationPath,
  CreateDocumentRequest,
  DocumentMutationResponse,
  DocumentPath,
  DocumentListResponse,
  DocumentHistoryResponse,
  DocumentHistorySnapshotResponse,
  DocumentHistoryPath,
  DocumentTrashResponse,
  UpdateDocumentRequest,
} from "./schemas.js";

export class DocsGroup extends HttpApiGroup.make("docs").add(
  HttpApiEndpoint.get("getGuildDocuments", "/guilds/:guildId/docs", {
    params: DocumentOrganizationPath,
    success: DocumentListResponse,
    error: HttpErrorResponse.pipe(HttpApiSchema.status(403)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildDocuments")
    .annotate(OpenApi.Summary, "Get guild documents")
    .annotate(OpenApi.Description, "Summaries without document content."),
  HttpApiEndpoint.post("createGuildDocument", "/guilds/:guildId/docs", {
    params: DocumentOrganizationPath,
    payload: CreateDocumentRequest,
    success: DocumentResponse.pipe(HttpApiSchema.status(201)),
    error: HttpErrorResponse.pipe(HttpApiSchema.status(409)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createGuildDocument")
    .annotate(OpenApi.Summary, "Create guild document")
    .annotate(OpenApi.Description, "The document starts empty."),
  HttpApiEndpoint.get("getGuildDocumentTrash", "/guilds/:guildId/docs/trash", {
    params: DocumentOrganizationPath,
    success: DocumentTrashResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildDocumentTrash")
    .annotate(OpenApi.Summary, "Get deleted guild documents"),
  HttpApiEndpoint.get(
    "getGuildDocumentHistory",
    "/guilds/:guildId/docs/:docId/history",
    {
      params: DocumentPath,
      success: DocumentHistoryResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildDocumentHistory")
    .annotate(OpenApi.Summary, "Get guild document history")
    .annotate(
      OpenApi.Description,
      "Version metadata only; read a snapshot for its content.",
    ),
  HttpApiEndpoint.get(
    "getGuildDocumentHistorySnapshot",
    "/guilds/:guildId/docs/:docId/history/:historyId",
    {
      params: DocumentHistoryPath,
      success: DocumentHistorySnapshotResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildDocumentHistorySnapshot")
    .annotate(OpenApi.Summary, "Get guild document history snapshot"),
  HttpApiEndpoint.get("getGuildDocument", "/guilds/:guildId/docs/:docId", {
    params: DocumentPath,
    success: DocumentResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildDocument")
    .annotate(OpenApi.Summary, "Get guild document")
    .annotate(OpenApi.Description, "Includes its current Lexical state."),
  HttpApiEndpoint.put("updateGuildDocument", "/guilds/:guildId/docs/:docId", {
    params: DocumentPath,
    payload: UpdateDocumentRequest,
    success: DocumentResponse,
    error: HttpErrorResponse.pipe(HttpApiSchema.status(409)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateGuildDocument")
    .annotate(OpenApi.Summary, "Update guild document")
    .annotate(
      OpenApi.Description,
      "Save document title and Lexical state; fails with 409 when `baseVersion` is older than the current version",
    ),
  HttpApiEndpoint.delete(
    "deleteGuildDocument",
    "/guilds/:guildId/docs/:docId",
    {
      params: DocumentPath,
      success: DocumentMutationResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteGuildDocument")
    .annotate(OpenApi.Summary, "Move guild document to trash")
    .annotate(
      OpenApi.Description,
      "Soft delete: the document can be restored until it is permanently deleted.",
    ),
  HttpApiEndpoint.post(
    "restoreGuildDocument",
    "/guilds/:guildId/docs/:docId/restore",
    {
      params: DocumentPath,
      success: DocumentMutationResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "restoreGuildDocument")
    .annotate(OpenApi.Summary, "Restore guild document"),
  HttpApiEndpoint.delete(
    "purgeGuildDocument",
    "/guilds/:guildId/docs/:docId/purge",
    {
      params: DocumentPath,
      success: DocumentMutationResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "purgeGuildDocument")
    .annotate(OpenApi.Summary, "Permanently delete guild document")
    .annotate(
      OpenApi.Description,
      "Fails with 409 when the document is not in trash.",
    ),
) {}
