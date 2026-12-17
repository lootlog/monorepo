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

        const json =
          isJsonObject(response.content) &&
          response.content["application/json"];

        if (!isJsonObject(json) || !json.schema)
          throw new Error(`Unsupported response for ${key}`);
        schemas.push(json.schema);
      }

      operations.set(key, schemas);
    }
  }

  return operations;
};

export const addResponseGuards = (filePath: string, input: JsonObject) => {
  const document = transformOpenApiDocument(input);
  const operations = responseSchemas(document.paths ?? {});
  const components = document.components?.schemas ?? {};
  const guards = new Map<string, string>();

  const checkObject = (schema: JsonObject, value: string): string => {
    const checks = [`isResponseObject(${value})`];
    const fields = isJsonObject(schema.properties) ? schema.properties : {};

    for (const [key, field] of Object.entries(fields)) {
      const property = `${value}[${javascriptLiteral(key)}]`;
      const valid = check(field, property);
      checks.push(
        Array.isArray(schema.required) && schema.required.includes(key)
          ? valid
          : `(${property} === undefined || ${valid})`,
      );
    }

    if (isJsonObject(schema.additionalProperties)) {
      const valid = check(schema.additionalProperties, "item");

      checks.push(`Object.values(${value}).every((item) => ${valid})`);
    }

    return `(${checks.join(" && ")})`;
  };

  const check = (schema: JsonValue | undefined, value: string): string => {
    if (!isJsonObject(schema)) throw new Error("Missing response schema");

    if (schema.nullable)
      return `(${value} === null || ${check({ ...schema, nullable: false }, value)})`;

    if (Predicate.isString(schema.$ref)) {
      const key = schema.$ref.replace(/^#\/components\/schemas\//, "");

      if (!/^\w+$/.test(key)) throw new Error(`Unsupported reference ${key}`);
      const name = `matches_${key}`;

      if (!guards.has(name)) {
        guards.set(name, "");
        guards.set(
          name,
          `function ${name}(v: unknown): boolean { return ${check(components[key], "v")} }`,
        );
      }

      return `${name}(${value})`;
    }

    if (Array.isArray(schema.enum))
      return `(${schema.enum.map((item) => `${value} === ${javascriptLiteral(item)}`).join(" || ")})`;

    for (const keyword of ["anyOf", "allOf"]) {
      const variants = schema[keyword];

      if (Array.isArray(variants))
        return `(${variants.map((item) => check(item, value)).join(keyword === "anyOf" ? " || " : " && ")})`;
    }

    switch (schema.type) {
      case "object":
        return checkObject(schema, value);
      case "array":
        return `(Array.isArray(${value}) && ${value}.every((item: unknown) => ${check(schema.items, "item")}))`;
      case "integer":
        return `Number.isInteger(${value})`;
      case "number":
        return `Number.isFinite(${value})`;
      case "string":
      case "boolean":
        return `typeof ${value} === "${schema.type}"`;
      default:
        if (
          Object.keys(schema).every((key) =>
            ["description", "example", "nullable"].includes(key),
          )
        )
          return `${value} !== undefined`;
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

      const predicate = schemas
        .map((schema) =>
          schema === undefined
            ? "v === undefined || v === null"
            : check(schema, "v"),
        )
        .join(" || ");

      return `${call},\n  (v): v is ${type} => ${predicate}\n);`;
    },
  );

  if (operations.size > 0)
    throw new Error(`Incomplete response validation in ${filePath}`);

  writeFileSync(
    filePath,
    `${source.trimEnd()}\n\nfunction isResponseObject(v: unknown): v is Record<string, unknown> { return typeof v === "object" && v !== null && !Array.isArray(v) }\n\n${Array.from(guards.values()).join("\n")}\n`,
  );
};
