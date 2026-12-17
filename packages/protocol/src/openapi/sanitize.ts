import { Predicate } from "effect";

type OpenApiDictionary = Record<string, unknown>;

const httpMethods = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
]);

export function sanitizeOpenApiDocument<TDocument>(document: TDocument) {
  stripTypedObjectAdditionalProperties(document);
  stripUnsupportedOpenApiKeywords(document);
  ensurePathParameters(document);

  return document;
}

function stripTypedObjectAdditionalProperties(value: unknown) {
  if (Array.isArray(value)) {
    value.forEach(stripTypedObjectAdditionalProperties);

    return;
  }

  if (!Predicate.isObject(value)) return;

  if (Object.hasOwn(value, "properties")) {
    delete value.additionalProperties;

    if (Array.isArray(value.allOf)) {
      const declared = value.allOf.filter(
        (member) => !isAdditionalPropertiesOnly(member),
      );

      if (declared.length === 0) delete value.allOf;
      else value.allOf = declared;
    }
  }

  Object.values(value).forEach(stripTypedObjectAdditionalProperties);
}

function isAdditionalPropertiesOnly(value: unknown) {
  return (
    Predicate.isObject(value) &&
    Object.keys(value).every((key) =>
      ["type", "additionalProperties"].includes(key),
    ) &&
    Object.hasOwn(value, "additionalProperties")
  );
}

function stripUnsupportedOpenApiKeywords(value: unknown) {
  if (Array.isArray(value)) {
    value.forEach(stripUnsupportedOpenApiKeywords);

    return;
  }

  if (!Predicate.isObject(value)) return;

  if (Object.hasOwn(value, "propertyNames")) {
    delete value.propertyNames;
  }

  if (Object.hasOwn(value, "const")) {
    value.enum = [value.const];
    delete value.const;
  }

  Object.values(value).forEach(stripUnsupportedOpenApiKeywords);
}

function ensurePathParameters(document: unknown) {
  if (!Predicate.isObject(document) || !Predicate.isObject(document.paths)) {
    return;
  }

  for (const [pathName, pathItem] of Object.entries(document.paths)) {
    if (!Predicate.isObject(pathItem)) continue;

    const pathParameterNames = Array.from(
      pathName.matchAll(/\{([^}]+)\}/g),
      (match) => match[1],
    );

    if (pathParameterNames.length === 0) continue;

    for (const [methodName, operation] of Object.entries(pathItem)) {
      if (!httpMethods.has(methodName) || !Predicate.isObject(operation)) {
        continue;
      }

      const pathLevelParameters = Array.isArray(pathItem.parameters)
        ? pathItem.parameters
        : [];

      const parameters = Array.isArray(operation.parameters)
        ? operation.parameters
        : [];

      for (const parameterName of pathParameterNames) {
        const existingParameter = [...pathLevelParameters, ...parameters].find(
          (parameter): parameter is OpenApiDictionary =>
            Predicate.isObject(parameter) &&
            parameter.in === "path" &&
            parameter.name === parameterName,
        );

        if (!existingParameter) {
          parameters.push({
            name: parameterName,
            in: "path",
            required: true,
            schema: { type: "string" },
          });
          continue;
        }

        if (
          !Predicate.isObject(existingParameter.schema) ||
          Object.keys(existingParameter.schema).length === 0
        ) {
          existingParameter.schema = { type: "string" };
        }
      }

      operation.parameters = parameters;
    }
  }
}
