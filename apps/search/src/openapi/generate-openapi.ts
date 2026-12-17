import {
  integerSchema,
  preserveOpenApi30Contract,
} from "@lootlog/schema/openapi-compatibility";
import { OpenApi } from "effect/http-api";
import { stringify } from "yaml";
import { SearchApi } from "#src/http-api/search-api";

const document = OpenApi.fromApi(SearchApi);

preserveOpenApi30Contract(
  document,
  {
    "PlayersController_getPlayers:limit": {
      schema: { ...integerSchema(1, 100), default: 10 },
    },
  },
  {},
);

await Bun.write(
  new URL("../../openapi.yaml", import.meta.url),
  stringify(document, { lineWidth: 0 }),
);
