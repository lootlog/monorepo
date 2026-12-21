import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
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

export class DocsGroup extends apiGroup("docs")
  .add(
    HttpApiEndpoint.get("getGuildDocuments", "/guilds/:guildId/docs", {
      params: DocumentOrganizationPath,
      success: DocumentListResponse,
      error: httpErrors(403),
    })
      .annotate(OpenApi.Summary, "Get guild documents")
      .annotate(OpenApi.Description, "Summaries without document content."),
    HttpApiEndpoint.post("createGuildDocument", "/guilds/:guildId/docs", {
      params: DocumentOrganizationPath,
      payload: CreateDocumentRequest,
      success: DocumentResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(409),
    })
      .annotate(OpenApi.Summary, "Create guild document")
      .annotate(OpenApi.Description, "The document starts empty."),
    HttpApiEndpoint.get(
      "getGuildDocumentTrash",
      "/guilds/:guildId/docs/trash",
      {
        params: DocumentOrganizationPath,
        success: DocumentTrashResponse,
      },
    ).annotate(OpenApi.Summary, "Get deleted guild documents"),
    HttpApiEndpoint.get(
      "getGuildDocumentHistory",
      "/guilds/:guildId/docs/:docId/history",
      {
        params: DocumentPath,
        success: DocumentHistoryResponse,
      },
    )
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
    ).annotate(OpenApi.Summary, "Get guild document history snapshot"),
    HttpApiEndpoint.get("getGuildDocument", "/guilds/:guildId/docs/:docId", {
      params: DocumentPath,
      success: DocumentResponse,
    })
      .annotate(OpenApi.Summary, "Get guild document")
      .annotate(OpenApi.Description, "Includes its current Lexical state."),
    HttpApiEndpoint.put("updateGuildDocument", "/guilds/:guildId/docs/:docId", {
      params: DocumentPath,
      payload: UpdateDocumentRequest,
      success: DocumentResponse,
      error: httpErrors(409),
    })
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
    ).annotate(OpenApi.Summary, "Restore guild document"),
    HttpApiEndpoint.delete(
      "purgeGuildDocument",
      "/guilds/:guildId/docs/:docId/purge",
      {
        params: DocumentPath,
        success: DocumentMutationResponse,
      },
    )
      .annotate(OpenApi.Summary, "Permanently delete guild document")
      .annotate(
        OpenApi.Description,
        "Fails with 409 when the document is not in trash.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
