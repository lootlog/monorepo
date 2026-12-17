import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import {
  SentNotificationResponse,
  SendNotificationRequest,
  NotificationPath,
  VolunteerForPartyRequest,
  NotificationGoingRequest,
  NotificationGoingResponse,
} from "./schemas.js";

export class MessagingGroup extends HttpApiGroup.make("messaging").add(
  HttpApiEndpoint.post("sendNotification", "/messaging", {
    payload: SendNotificationRequest,
    success: SentNotificationResponse.pipe(HttpApiSchema.status(201)),
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(400)),
      HttpErrorResponse.pipe(HttpApiSchema.status(401)),
      HttpErrorResponse.pipe(HttpApiSchema.status(403)),
      HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      HttpErrorResponse.pipe(HttpApiSchema.status(429)),
      HttpErrorResponse.pipe(HttpApiSchema.status(503)),
    ],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "sendNotification")
    .annotate(OpenApi.Summary, "Send notification"),
  HttpApiEndpoint.post(
    "volunteerForNotification",
    "/messaging/:notificationId/volunteer",
    {
      params: NotificationPath,
      payload: VolunteerForPartyRequest,
      success: HttpApiSchema.Empty(201),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "volunteerForNotification")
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
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(429)),
        HttpErrorResponse.pipe(HttpApiSchema.status(503)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "markNotificationGoing")
    .annotate(OpenApi.Summary, "Answer an NPC notification with going")
    .annotate(
      OpenApi.Description,
      "Tell your Lootlog that you are going to the notification's NPC, or take it back. Members who received the notification see who is going.",
    ),
) {}
