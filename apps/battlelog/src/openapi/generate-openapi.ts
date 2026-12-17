import {
  preserveOpenApi30Contract,
  setOpenApiCompatibilityValue,
} from "@lootlog/schema/openapi-compatibility";
import { OpenApi } from "effect/http-api";
import { stringify } from "yaml";
import { BattlelogApi } from "../http-api/battlelog-api.js";

const document = OpenApi.fromApi(BattlelogApi);

const integer = (maximum = Number.MAX_SAFE_INTEGER) => ({
  schema: { type: "integer", minimum: 1, maximum },
});

const boolean = { schema: { type: "boolean" } };

type ParameterPatch = {
  schema: {
    type: string;
    minimum?: number;
    maximum?: number;
    default?: number;
  };
};

const parameterSchemas = new Map<string, ParameterPatch>(
  Object.entries({
    "getDashboardBattles:size": {
      schema: { type: "number", minimum: 1, maximum: 100, default: 20 },
    },
    "getDashboardBattles:minLevel": {
      schema: { type: "number", minimum: 1, maximum: 1000 },
    },
    "getDashboardBattles:maxLevel": {
      schema: { type: "number", minimum: 1, maximum: 1000 },
    },
    "getDashboardBattles:includeTotal": boolean,
    "getDashboardBattles:public": boolean,
    "getDashboardBattles:ph": boolean,
    "getDashboardBattles:matchmaking": boolean,
    "getBattleAnalytics:minLevel": integer(),
    "getBattleAnalytics:maxLevel": integer(),
    "getBattleAnalytics:ph": boolean,
    "getBattleAnalytics:matchmaking": boolean,
  }),
);

const statisticOperations = [
  "getCombatProfile",
  "getProfessionWinRate",
  "getHeadToHead",
  "getCurrentStreak",
  "getBattleDuration",
  "getPhGrowth",
  "getRatingGrowth",
  "getRatingDeltaByOpponent",
  "getPlayerVsPlayerBattles",
] as const;

for (const operationId of statisticOperations) {
  for (const name of ["minLevel", "maxLevel", "size", "minBattles"] as const) {
    parameterSchemas.set(`${operationId}:${name}`, integer());
  }

  for (const name of ["includeTotal", "ph", "matchmaking"] as const) {
    parameterSchemas.set(`${operationId}:${name}`, boolean);
  }
}

preserveOpenApi30Contract(document, Object.fromEntries(parameterSchemas), {});

setOpenApiCompatibilityValue(
  document,
  [
    "components",
    "schemas",
    "BattleRawResponseDto_Output",
    "properties",
    "rawData",
    "properties",
    "sourceEvents",
    "items",
  ],
  {},
);

const HTTP_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
] as const;

for (const [path, pathItem] of Object.entries(document.paths)) {
  document.paths[path] = Object.fromEntries(
    Object.entries(pathItem).sort(([left], [right]) => {
      const leftIndex = HTTP_METHODS.findIndex((method) => method === left);
      const rightIndex = HTTP_METHODS.findIndex((method) => method === right);

      if (leftIndex === -1 || rightIndex === -1) {
        return left.localeCompare(right);
      }

      return leftIndex - rightIndex;
    }),
  );
}

await Bun.write(
  new URL("../../openapi.yaml", import.meta.url),
  stringify(document, { lineWidth: 0 }),
);
