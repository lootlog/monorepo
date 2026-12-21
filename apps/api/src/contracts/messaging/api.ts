import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  SentNotificationResponse,
  SendNotificationRequest,
  NotificationPath,
  VolunteerForPartyRequest,
  NotificationGoingRequest,
  NotificationGoingResponse,
} from "./schemas.js";

export class MessagingGroup extends apiGroup("messaging")
  .add(
    HttpApiEndpoint.post("sendNotification", "/messaging", {
      payload: SendNotificationRequest,
      success: SentNotificationResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(400, 401, 403, 409, 429, 503),
    }).annotate(OpenApi.Summary, "Send notification"),
    HttpApiEndpoint.post(
      "volunteerForNotification",
      "/messaging/:notificationId/volunteer",
      {
        params: NotificationPath,
        payload: VolunteerForPartyRequest,
        success: HttpApiSchema.Empty(201),
        error: httpErrors(400, 401, 403),
      },
    )
      .annotate(OpenApi.Summary, "Volunteer for NPC notification")
      .annotate(
        OpenApi.Description,
        "Send a volunteer request to the notification creator",
      ),
    HttpApiEndpoint.put(
      "markNotificationGoing",
      "/messaging/:notificationId/going",
      {
        params: NotificationPath,
        payload: NotificationGoingRequest,
        success: NotificationGoingResponse,
        error: httpErrors(400, 401, 403, 404, 429, 503),
      },
    )
      .annotate(OpenApi.Summary, "Answer an NPC notification with going")
      .annotate(
        OpenApi.Description,
        "Tell your Lootlog that you are going to the notification's NPC, or take it back. Members who received the notification see who is going.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
