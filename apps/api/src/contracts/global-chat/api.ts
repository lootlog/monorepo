import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  GlobalChatChannelQuery,
  GlobalChatMessageParams,
  GlobalChatMessageResponse,
  GlobalChatMessagesQuery,
  GlobalChatMessagesResponse,
  GlobalChatMuteParams,
  GlobalChatMuteResponse,
  GlobalChatMutesResponse,
  GlobalChatWorldsResponse,
  MuteGlobalChatSenderRequest,
  PinGlobalChatMessageRequest,
  SendGlobalChatMessageRequest,
} from "./schemas.js";

export class GlobalChatGroup extends apiGroup("globalChat")
  .add(
    HttpApiEndpoint.get("getGlobalChatWorlds", "/global-chat/worlds", {
      success: GlobalChatWorldsResponse,
      error: httpErrors(403),
    })
      .annotate(OpenApi.Summary, "Get global chat worlds")
      .annotate(
        OpenApi.Description,
        "List the worlds that have their own global chat channel",
      ),
    HttpApiEndpoint.get("getGlobalChatMessages", "/global-chat/messages", {
      query: GlobalChatMessagesQuery,
      success: GlobalChatMessagesResponse,
      error: httpErrors(403, 404),
    })
      .annotate(OpenApi.Summary, "Get global chat messages")
      .annotate(
        OpenApi.Description,
        "Read one page of a global chat channel shared by every Member of any Organization",
      ),
    HttpApiEndpoint.post("sendGlobalChatMessage", "/global-chat/messages", {
      payload: SendGlobalChatMessageRequest,
      success: GlobalChatMessageResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(403, 404, 429),
    })
      .annotate(OpenApi.Summary, "Send global chat message")
      .annotate(
        OpenApi.Description,
        "Send a plain-text message to a global chat channel; muted senders are refused, and only global chat admins may send it to every channel at once",
      ),
    HttpApiEndpoint.delete(
      "deleteGlobalChatMessage",
      "/global-chat/messages/:messageId",
      {
        params: GlobalChatMessageParams,
        query: GlobalChatChannelQuery,
        success: HttpApiSchema.Empty(204),
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Delete global chat message")
      .annotate(
        OpenApi.Description,
        "Remove a message from a global chat channel; global chat admins only",
      ),
  )
  .add(
    HttpApiEndpoint.put("pinGlobalChatMessage", "/global-chat/pinned-message", {
      payload: PinGlobalChatMessageRequest,
      success: GlobalChatMessageResponse,
      error: httpErrors(403, 404),
    })
      .annotate(OpenApi.Summary, "Pin global chat message")
      .annotate(
        OpenApi.Description,
        "Pin one message above a global chat channel, replacing any pinned one; global chat admins only",
      ),
    HttpApiEndpoint.delete(
      "unpinGlobalChatMessage",
      "/global-chat/pinned-message",
      {
        query: GlobalChatChannelQuery,
        success: HttpApiSchema.Empty(204),
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Unpin global chat message")
      .annotate(
        OpenApi.Description,
        "Remove the pinned message of a global chat channel; global chat admins only",
      ),
    HttpApiEndpoint.get("getGlobalChatMutes", "/global-chat/mutes", {
      success: GlobalChatMutesResponse,
      error: httpErrors(403),
    })
      .annotate(OpenApi.Summary, "Get global chat mutes")
      .annotate(
        OpenApi.Description,
        "List senders who may not write in the global chat; global chat admins only",
      ),
    HttpApiEndpoint.post("muteGlobalChatSender", "/global-chat/mutes", {
      payload: MuteGlobalChatSenderRequest,
      success: GlobalChatMuteResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(403, 404),
    })
      .annotate(OpenApi.Summary, "Mute global chat sender")
      .annotate(
        OpenApi.Description,
        "Stop the sender of a kept message from writing in every global chat channel; global chat admins only",
      ),
    HttpApiEndpoint.delete(
      "unmuteGlobalChatSender",
      "/global-chat/mutes/:muteId",
      {
        params: GlobalChatMuteParams,
        success: HttpApiSchema.Empty(204),
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Unmute global chat sender")
      .annotate(
        OpenApi.Description,
        "Lift a global chat mute; global chat admins only",
      ),
    HttpApiEndpoint.delete(
      "unmuteGlobalChatMessageSender",
      "/global-chat/messages/:messageId/sender-mute",
      {
        params: GlobalChatMessageParams,
        query: GlobalChatChannelQuery,
        success: HttpApiSchema.Empty(204),
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Unmute global chat message sender")
      .annotate(
        OpenApi.Description,
        "Lift the mute of the sender of a kept message; 404 when the sender is not muted; global chat admins only",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
