import {
  Context,
  Equal,
  type JsonSchema,
  Predicate,
  Schema,
  SchemaAST,
} from "effect";
import { HttpMethod } from "effect/http";
import {
  type HttpApiEndpoint,
  type HttpApiGroup,
  HttpApi,
  OpenApi,
} from "effect/http-api";
import { stringify } from "yaml";

const OPERATION_METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
] as const satisfies ReadonlyArray<OpenApi.OpenAPISpecMethodName>;

const SCALAR_TYPES = new Set([
  "string",
  "number",
  "integer",
  "boolean",
  "null",
]);

const DEFINITION_PREFIX = "#/$defs/";

const COMPONENT_PREFIX = "#/components/schemas/";

const definitionName = (schema: JsonSchema.JsonSchema) =>
  Predicate.isString(schema.$ref) && schema.$ref.startsWith(DEFINITION_PREFIX)
    ? schema.$ref.slice(DEFINITION_PREFIX.length)
    : undefined;

const nestedSchemas = (schema: JsonSchema.JsonSchema) =>
  Object.values(schema).flatMap((child) => {
    if (Array.isArray(child)) return child.filter(Predicate.isObject);

    return Predicate.isObject(child) ? [child] : [];
  });

const isScalarSchema = (
  schema: JsonSchema.JsonSchema,
  definitions: JsonSchema.Definitions,
  visited: ReadonlySet<string> = new Set(),
): boolean => {
  const name = definitionName(schema);

  if (name !== undefined) {
    const definition = definitions[name];

    return (
      definition !== undefined &&
      !visited.has(name) &&
      isScalarSchema(definition, definitions, new Set([...visited, name]))
    );
  }

  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf
      .filter(Predicate.isObject)
      .every((variant) => isScalarSchema(variant, definitions, visited));
  }

  if (schema.type === "array") {
    return (
      Predicate.isObject(schema.items) &&
      isScalarSchema(schema.items, definitions, visited)
    );
  }

  return (
    Array.isArray(schema.enum) ||
    schema.const !== undefined ||
    (Predicate.isString(schema.type) && SCALAR_TYPES.has(schema.type))
  );
};

const isNullSchema = (schema: JsonSchema.JsonSchema) =>
  Object.keys(schema).length === 1 && schema.type === "null";

const withoutNullVariant = (
  schema: JsonSchema.JsonSchema,
): JsonSchema.JsonSchema => {
  if (!Array.isArray(schema.anyOf)) return schema;

  const variants = schema.anyOf.filter(
    (variant) => !Predicate.isObject(variant) || !isNullSchema(variant),
  );

  const [only] = variants;

  if (variants.length === 1 && Predicate.isObject(only)) {
    const { anyOf: _, ...rest } = schema;

    return { ...rest, ...only };
  }

  return { ...schema, anyOf: variants };
};

const addReferencedDefinitions = (
  schema: JsonSchema.JsonSchema,
  definitions: JsonSchema.Definitions,
  components: JsonSchema.Definitions,
) => {
  const name = definitionName(schema);
  const definition = name === undefined ? undefined : definitions[name];

  if (name !== undefined && definition !== undefined) {
    const existing = components[name];

    if (existing !== undefined && !Equal.equals(existing, definition)) {
      throw new Error(`Conflicting OpenAPI component schema: ${name}`);
    }

    if (existing === undefined) {
      components[name] = definition;
      addReferencedDefinitions(definition, definitions, components);
    }
  }

  for (const nested of nestedSchemas(schema)) {
    addReferencedDefinitions(nested, definitions, components);
  }
};

const parameterSources = (endpoint: HttpApiEndpoint.Top) => {
  const sources: Array<readonly ["path" | "query", Schema.Top]> = [];

  if (endpoint.params !== undefined) sources.push(["path", endpoint.params]);

  if (endpoint.query !== undefined) sources.push(["query", endpoint.query]);

  if (!HttpMethod.hasBody(endpoint.method)) {
    for (const { schemas } of endpoint.payload.values()) {
      for (const payload of schemas) sources.push(["query", payload]);
    }
  }

  return sources;
};

const operationIdOf = (
  group: HttpApiGroup.Top,
  endpoint: HttpApiEndpoint.Top,
) =>
  Context.getOrElse(endpoint.annotations, OpenApi.Identifier, () =>
    group.topLevel
      ? endpoint.identifier
      : `${group.identifier}.${endpoint.identifier}`,
  );

const describeDecodedParameters = <
  Id extends string,
  Groups extends HttpApiGroup.Constraint,
>(
  api: HttpApi.HttpApi<Id, Groups>,
  document: OpenApi.OpenAPISpec,
) => {
  const parameterSchemas = new Map<string, JsonSchema.JsonSchema>();
  const components = document.components.schemas;

  HttpApi.reflect(api, {
    onGroup: () => undefined,
    onEndpoint: ({ group, endpoint }) => {
      const operationId = operationIdOf(group, endpoint);

      for (const [location, codec] of parameterSources(endpoint)) {
        const decoded = SchemaAST.toType(codec.ast);

        if (!SchemaAST.isObjects(decoded)) continue;

        const { schema, definitions } = Schema.toJsonSchemaDocument(
          Schema.make(decoded),
        );

        const rootName = definitionName(schema);

        const root =
          rootName === undefined ? schema : (definitions[rootName] ?? {});

        const properties = Predicate.isObject(root.properties)
          ? Object.entries(root.properties)
          : [];

        for (const [name, property] of properties) {
          if (
            !Predicate.isObject(property) ||
            !isScalarSchema(property, definitions)
          ) {
            continue;
          }

          parameterSchemas.set(
            `${operationId}:${location}:${name}`,
            withoutNullVariant(property),
          );
          addReferencedDefinitions(property, definitions, components);
        }
      }
    },
  });

  for (const pathItem of Object.values(document.paths)) {
    for (const method of OPERATION_METHODS) {
      const operation = pathItem[method];

      for (const parameter of operation?.parameters ?? []) {
        const schema = parameterSchemas.get(
          `${operation?.operationId}:${parameter.in}:${parameter.name}`,
        );

        if (schema !== undefined) parameter.schema = schema;
      }
    }
  }
};

const reference = (prefix: string, name: string) => `"${prefix}${name}"`;

const duplicateComponentNames = (components: JsonSchema.Definitions) => {
  const duplicates = new Map<string, string>();

  for (const [name, schema] of Object.entries(components)) {
    const base = /^(.+)_[1-9][0-9]*$/u.exec(name)?.[1];
    const baseSchema = base === undefined ? undefined : components[base];

    if (base === undefined || baseSchema === undefined) continue;

    const normalized = JSON.stringify(schema).replaceAll(
      reference(COMPONENT_PREFIX, name),
      reference(COMPONENT_PREFIX, base),
    );

    if (normalized === JSON.stringify(baseSchema)) duplicates.set(name, base);
  }

  return duplicates;
};

const serializeOpenApiDocument = (document: OpenApi.OpenAPISpec) => {
  const duplicates = duplicateComponentNames(document.components.schemas);

  for (const name of duplicates.keys())
    delete document.components.schemas[name];

  let serialized = JSON.stringify(document).replaceAll(
    `"${DEFINITION_PREFIX}`,
    `"${COMPONENT_PREFIX}`,
  );

  for (const [name, base] of duplicates) {
    serialized = serialized.replaceAll(
      reference(COMPONENT_PREFIX, name),
      reference(COMPONENT_PREFIX, base),
    );
  }

  return stringify(JSON.parse(serialized), { lineWidth: 0 });
};

export const writeOpenApiDocument = <
  Id extends string,
  Groups extends HttpApiGroup.Constraint,
>(
  api: HttpApi.HttpApi<Id, Groups>,
  target: URL,
) => {
  const document = OpenApi.fromApi(api);

  describeDecodedParameters(api, document);

  return Bun.write(target, serializeOpenApiDocument(document));
};
