import { readFileSync, writeFileSync } from "node:fs";
import { Predicate } from "effect";
import { isJsonObject, type JsonObject, type JsonValue } from "./generation";
import transformOpenApiDocument from "./openapi-transformer";

const javascriptLiteral = (value: JsonValue) =>
  JSON.stringify(value).replace(
    /[<>\u2028\u2029]/gu,
    (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

const operationKey = (name: string) =>
  name.replaceAll(/[_.]/g, "").toLowerCase();

const responseSchemas = (paths: Record<string, JsonObject>) => {
  const operations = new Map<string, (JsonValue | undefined)[]>();

  for (const path of Object.values(paths)) {
    for (const operation of Object.values(path)) {
      if (
        !isJsonObject(operation) ||
        !Predicate.isString(operation.operationId) ||
        !isJsonObject(operation.responses)
      )
        continue;
      const key = operationKey(operation.operationId);

      if (operations.has(key)) throw new Error(`Duplicate operation ${key}`);
      const schemas = [];

      for (const [status, response] of Object.entries(operation.responses)) {
        if (!status.startsWith("2") || !isJsonObject(response)) continue;

        if (!response.content) {
          schemas.push(undefined);
          continue;
        }

        if (!isJsonObject(response.content))
          throw new Error(`Invalid response for ${key}`);

        const media =
          response.content["application/json"] ?? response.content["image/png"];

        if (!isJsonObject(media) || !media.schema)
          throw new Error(`Unsupported response for ${key}`);
        schemas.push(media.schema);
      }

      operations.set(key, schemas);
    }
  }

  return operations;
};

const RESPONSE_CHECK_HELPERS = [
  `function isResponseObject(v: unknown): v is Record<string, unknown> { return typeof v === "object" && v !== null && !Array.isArray(v) }`,
  `function is_string(v: unknown): boolean { return typeof v === "string" }`,
  `function is_boolean(v: unknown): boolean { return typeof v === "boolean" }`,
  `function is_null(v: unknown): boolean { return v === null }`,
  `function is_defined(v: unknown): boolean { return v !== undefined }`,
  `function is_empty(v: unknown): boolean { return v === undefined || v === null }`,
  `function is_blob(v: unknown): boolean { return v instanceof Blob }`,
  `function is_literal(expected: unknown): ResponseCheck { return (v) => v === expected }`,
  `function is_one_of(...allowed: unknown[]): ResponseCheck { return (v) => allowed.includes(v) }`,
  `function is_array_of(item: ResponseCheck): ResponseCheck { return (v) => Array.isArray(v) && v.every((entry: unknown) => item(entry)) }`,
  `function is_any_of(...checks: ResponseCheck[]): ResponseCheck { return (v) => checks.some((check) => check(v)) }`,
  `function is_all_of(...checks: ResponseCheck[]): ResponseCheck { return (v) => checks.every((check) => check(v)) }`,
  `function is_object(required: Record<string, ResponseCheck>, optional: Record<string, ResponseCheck> = {}, additional?: ResponseCheck): ResponseCheck {
  const requiredFields = Object.entries(required);
  const optionalFields = Object.entries(optional);
  return (v) => isResponseObject(v) && requiredFields.every(([key, check]) => check(v[key])) && optionalFields.every(([key, check]) => v[key] === undefined || check(v[key])) && (additional === undefined || Object.values(v).every((entry) => additional(entry)));
}`,
  `function lazy_check(build: () => ResponseCheck): ResponseCheck { let check: ResponseCheck | undefined; return (v) => (check ??= build())(v) }`,
];

const helperName = (helper: string) =>
  /^function (\w+)/.exec(helper)?.[1] ?? "";

const usedHelpers = (checks: string) => {
  const used = RESPONSE_CHECK_HELPERS.filter((helper) =>
    new RegExp(`\\b${helperName(helper)}\\b`).test(checks),
  );

  const usesObjects = used.some((helper) => helperName(helper) === "is_object");

  return RESPONSE_CHECK_HELPERS.filter(
    (helper) =>
      used.includes(helper) ||
      (usesObjects && helperName(helper) === "isResponseObject"),
  );
};

const isCheckReference = (expression: string) => /^[\w.]+$/.test(expression);

export const addResponseGuards = (filePath: string, input: JsonObject) => {
  const document = transformOpenApiDocument(input);
  const operations = responseSchemas(document.paths ?? {});
  const components = document.components?.schemas ?? {};
  const guards = new Map<string, string>();
  const sharedEnums = new Map<string, string>();

  const checkEnum = (values: readonly JsonValue[]) => {
    const allowed = values.map((item) => javascriptLiteral(item)).join(", ");
    const name = sharedEnums.get(allowed) ?? `one_of_${sharedEnums.size + 1}`;

    sharedEnums.set(allowed, name);

    return name;
  };

  const fieldChecks = (fields: readonly (readonly [string, string])[]) =>
    `{${fields.map(([key, valid]) => `${javascriptLiteral(key)}: ${valid}`).join(", ")}}`;

  const checkObject = (schema: JsonObject): string => {
    const fields = isJsonObject(schema.properties) ? schema.properties : {};
    const required: [string, string][] = [];
    const optional: [string, string][] = [];

    for (const [key, field] of Object.entries(fields)) {
      if (key === "__proto__")
        throw new Error("Unsupported property __proto__");

      const isRequired =
        Array.isArray(schema.required) && schema.required.includes(key);

      (isRequired ? required : optional).push([key, check(field)]);
    }

    const parameters = [fieldChecks(required)];
    const hasAdditional = isJsonObject(schema.additionalProperties);

    if (optional.length > 0 || hasAdditional)
      parameters.push(fieldChecks(optional));

    if (hasAdditional) parameters.push(check(schema.additionalProperties));

    return `is_object(${parameters.join(", ")})`;
  };

  const checkComposition = (
    schema: JsonObject,
    keyword: "anyOf" | "allOf",
    variants: readonly JsonValue[],
  ): string => {
    const composed = `is_${keyword === "anyOf" ? "any" : "all"}_of(${variants.map((item) => check(item)).join(", ")})`;

    if (!schema.type && !schema.properties) return composed;

    const siblings: JsonObject = { ...schema, type: schema.type ?? "object" };
    delete siblings[keyword];

    return `is_all_of(${check(siblings)}, ${composed})`;
  };

  const check = (schema: JsonValue | undefined): string => {
    if (!isJsonObject(schema)) throw new Error("Missing response schema");

    if (Predicate.isString(schema.$ref)) {
      const key = schema.$ref.replace(/^#\/components\/schemas\//, "");

      if (!/^\w+$/.test(key)) throw new Error(`Unsupported reference ${key}`);
      const name = `matches_${key}`;

      if (!guards.has(name)) {
        guards.set(name, "");
        guards.set(
          name,
          `const ${name}: ResponseCheck = /*#__PURE__*/ lazy_check(() => ${check(components[key])});`,
        );
      }

      return name;
    }

    if (schema.const !== undefined)
      return `is_literal(${javascriptLiteral(schema.const)})`;

    if (Array.isArray(schema.enum)) return checkEnum(schema.enum);

    if (Array.isArray(schema.anyOf))
      return checkComposition(schema, "anyOf", schema.anyOf);

    if (Array.isArray(schema.oneOf))
      return checkComposition(schema, "anyOf", schema.oneOf);

    if (Array.isArray(schema.allOf))
      return checkComposition(schema, "allOf", schema.allOf);

    switch (schema.type) {
      case "object":
        return checkObject(schema);
      case "array":
        return schema.items === undefined
          ? "Array.isArray"
          : `is_array_of(${check(schema.items)})`;
      case "integer":
        return "Number.isInteger";
      case "number":
        return "Number.isFinite";
      case "string":
        return schema.format === "binary" ? "is_blob" : "is_string";
      case "boolean":
        return "is_boolean";
      case "null":
        return "is_null";
      default:
        if (
          Object.keys(schema).every((key) =>
            ["description", "examples", "title", "default"].includes(key),
          )
        )
          return "is_defined";
        throw new Error(
          `Unsupported response schema ${JSON.stringify(schema)}`,
        );
    }
  };

  const source = readFileSync(filePath, "utf8").replace(
    /(return \w+Fetch<(\w+(?:\[\])?(?: \| null)?)>\(get(\w+)Url\([\s\S]*?\n  \})\n\);/g,
    (_match, call: string, type: string, name: string) => {
      const key = operationKey(name);
      const schemas = operations.get(key);

      if (!schemas?.length) throw new Error(`Missing response for ${name}`);

      operations.delete(key);

      const variants = schemas.map((schema) =>
        schema === undefined ? "is_empty" : check(schema),
      );

      const [first = "", ...rest] = variants;

      const expression =
        rest.length === 0 ? first : `is_any_of(${variants.join(", ")})`;

      if (isCheckReference(expression))
        return `${call},\n  (v): v is ${type} => ${expression}(v)\n);`;

      const guard = `responds_${name}`;

      guards.set(
        guard,
        `const ${guard}: ResponseCheck = /*#__PURE__*/ lazy_check(() => ${expression});`,
      );

      return `${call},\n  (v): v is ${type} => ${guard}(v)\n);`;
    },
  );

  if (operations.size > 0)
    throw new Error(`Incomplete response validation in ${filePath}`);

  const checks = [
    ...Array.from(
      sharedEnums,
      ([allowed, name]) =>
        `const ${name}: ResponseCheck = /*#__PURE__*/ is_one_of(${allowed});`,
    ),
    ...guards.values(),
  ].join("\n");

  const helpers = usedHelpers(`${source}\n${checks}`);

  writeFileSync(
    filePath,
    [
      source.trimEnd(),
      ...(helpers.length > 0
        ? ["type ResponseCheck = (v: unknown) => boolean;", helpers.join("\n")]
        : []),
      ...(checks ? [checks] : []),
    ]
      .join("\n\n")
      .concat("\n"),
  );
};
