import {
  integerSchema,
  preserveOpenApi30Contract,
} from "@lootlog/schema/openapi-compatibility";
import { OpenApi } from "effect/http-api";
import { stringify } from "yaml";
import { CatalogApi } from "#src/http-api/catalog-api";

const document = OpenApi.fromApi(CatalogApi);

const numberWithDefault = (defaultValue: number) => ({
  schema: { type: "number", default: defaultValue },
});

const formArray = (items: { type: "string" }) => ({
  schema: { type: "array", items },
  style: "form",
  explode: true,
});

preserveOpenApi30Contract(
  document,
  {
    "getItems:ids": {
      schema: {
        type: "array",
        items: integerSchema(Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
      },
      style: "form",
      explode: true,
    },
    "getItems:rarities": formArray({ type: "string" }),
    "getItems:types": formArray({ type: "string" }),
    "getItems:professions": formArray({ type: "string" }),
    "getItems:minLevel": { schema: { type: "number" } },
    "getItems:maxLevel": { schema: { type: "number" } },
    "getItems:statKeys": formArray({ type: "string" }),
    "getItems:excludedStatKeys": formArray({
      type: "string",
    }),
    "getItems:legendaryBonuses": formArray({
      type: "string",
    }),
    "getItems:dropSourceTypes": formArray({ type: "string" }),
    "getItems:limit": numberWithDefault(24),
    "getItems:offset": numberWithDefault(0),
    "getNpcs:ids": {
      schema: {
        type: "array",
        items: integerSchema(Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
      },
      style: "form",
      explode: true,
    },
    "getNpcs:keys": formArray({ type: "string" }),
    "getNpcs:types": formArray({ type: "string" }),
    "getNpcs:bossOrigins": formArray({ type: "string" }),
    "getNpcs:minLevel": { schema: { type: "number" } },
    "getNpcs:maxLevel": { schema: { type: "number" } },
    "getNpcs:limit": numberWithDefault(24),
    "getNpcs:offset": numberWithDefault(0),
    "getOwnCatalogReports:subjectId": {
      schema: integerSchema(1, Number.MAX_SAFE_INTEGER),
    },
    "listCatalogReports:limit": {
      schema: { ...integerSchema(1, 100), default: 20 },
    },
    "listCatalogReports:offset": {
      schema: { ...integerSchema(0, Number.MAX_SAFE_INTEGER), default: 0 },
    },
  },
  {},
);

await Bun.write(
  new URL("../../openapi.yaml", import.meta.url),
  stringify(document, { lineWidth: 0 }),
);
