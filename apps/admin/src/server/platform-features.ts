import { PlatformFeatureChange } from "@lootlog/schema/platform-features";
import { createServerFn } from "@tanstack/react-start";
import { Effect, Schema } from "effect";
import { asOperator } from "./rpc.js";

export const listPlatformFeatures = createServerFn({ method: "GET" }).handler(
  () =>
    asOperator(({ auth, api }, session) =>
      Effect.andThen(auth.getOperator(session), api.listPlatformFeatures()),
    ),
);

export const setPlatformFeature = createServerFn({ method: "POST" })
  .validator(Schema.decodeUnknownSync(PlatformFeatureChange))
  .handler(async ({ data: change }) => {
    await asOperator(({ auth, api }, session) =>
      Effect.flatMap(auth.getOperator(session), (operator) =>
        api.setPlatformFeature({
          operatorUserId: operator.userId,
          operatorName: operator.name,
          change,
        }),
      ),
    );
  });
