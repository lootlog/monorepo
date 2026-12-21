import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  ChatMessageActionResponse,
  ChatOrganizationPath,
  ChatMessagePath,
  ChatMessagesResponse,
  ChatMessageResponse,
  SendChatMessageRequest,
} from "./schemas.js";

export class ChatGroup extends apiGroup("chat")
  .add(
    HttpApiEndpoint.get("getChatMessages", "/guilds/:guildId/chat-messages", {
      params: ChatOrganizationPath,
      success: ChatMessagesResponse,
      error: httpErrors(403, 404),
    }).annotate(OpenApi.Summary, "Get chat messages"),
    HttpApiEndpoint.post("sendChatMessage", "/guilds/:guildId/chat-messages", {
      params: ChatOrganizationPath,
      payload: SendChatMessageRequest,
      success: ChatMessageResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(403, 404),
    }).annotate(OpenApi.Summary, "Send chat message"),
    HttpApiEndpoint.delete(
      "clearChatMessages",
      "/guilds/:guildId/chat-messages",
      {
        params: ChatOrganizationPath,
        success: ChatMessageActionResponse,
        error: httpErrors(403, 404),
      },
    ).annotate(OpenApi.Summary, "Clear chat messages"),
    HttpApiEndpoint.delete(
      "deleteChatMessage",
      "/guilds/:guildId/chat-messages/:messageId",
      {
        params: ChatMessagePath,
        success: ChatMessageActionResponse,
        error: httpErrors(403, 404),
      },
    ).annotate(OpenApi.Summary, "Delete chat message"),
  )
  .middleware(BearerSecurityMiddleware) {}
