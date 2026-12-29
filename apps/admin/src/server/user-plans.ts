import type { UserEntitlementChange } from "@lootlog/schema/plans";
import { Effect } from "effect";
import { asOperator } from "./rpc.js";

export const getUserEntitlement = (userId: string) =>
  asOperator(({ auth, api }, session) =>
    Effect.andThen(
      auth.getOperator(session),
      api.getUserEntitlement({ userId }),
    ),
  );

export const setUserEntitlement = (
  userId: string,
  change: UserEntitlementChange,
) =>
  asOperator(({ auth, api }, session) =>
    Effect.flatMap(auth.getOperator(session), (operator) =>
      api.setUserEntitlement({
        userId,
        operatorUserId: operator.userId,
        change,
      }),
    ),
  );

export const listPremiumHolders = () =>
  asOperator(({ auth, api }, session) =>
    Effect.andThen(auth.getOperator(session), api.listPremiumHolders()),
  );

export const getUserPremium = (userId: string) =>
  asOperator(({ auth, api }, session) =>
    Effect.andThen(auth.getOperator(session), api.getUserPremium({ userId })),
  );

export const setUserPremium = (userId: string, granted: boolean) =>
  asOperator(({ auth, api }, session) =>
    Effect.flatMap(auth.getOperator(session), (operator) =>
      Effect.andThen(
        auth.getUserDetails({ ...session, userId }),
        api.setUserPremium({
          userId,
          operatorUserId: operator.userId,
          granted,
        }),
      ),
    ),
  );
