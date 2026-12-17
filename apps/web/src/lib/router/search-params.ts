import { type AnySchema, useNavigate, useSearch } from "@tanstack/react-router";
import { Schema, SchemaTransformation } from "effect";
import { isEqual } from "es-toolkit";
import { optionalOrUndefined } from "@lootlog/schema/stored-value";

const LIST_SEPARATOR = ",";

const ESCAPED_LIST_SEPARATOR = encodeURIComponent(LIST_SEPARATOR);

const SearchScalar = Schema.Union([
  Schema.String,
  Schema.Finite,
  Schema.Boolean,
]);

const SearchScalarList = Schema.Array(SearchScalar);

const SearchValue = Schema.Union([SearchScalar, SearchScalarList]);

type SearchValue = typeof SearchValue.Type;

const isSearchScalarList = Schema.is(SearchScalarList);

const firstText = (value: SearchValue) => {
  const first = isSearchScalarList(value) ? value[0] : value;

  return first === undefined ? undefined : String(first);
};

const searchParam = <To extends Schema.Top & { Type: SearchValue }>(
  to: To,
  decode: (value: SearchValue) => To["Type"] | undefined,
  encode: (value: To["Type"]) => SearchValue = (value) => value,
) =>
  optionalOrUndefined(
    Schema.UndefinedOr(SearchValue).pipe(
      Schema.decodeTo(
        Schema.UndefinedOr(Schema.toType(to)),
        SchemaTransformation.transform<
          To["Type"] | undefined,
          SearchValue | undefined
        >({
          decode: (value) => (value === undefined ? undefined : decode(value)),
          encode: (value) => (value === undefined ? undefined : encode(value)),
        }),
      ),
    ),
  );

export const SearchParamString = searchParam(Schema.String, firstText);

export const SearchParamInteger = searchParam(Schema.Finite, (value) => {
  const parsed = Number.parseInt(firstText(value) ?? "", 10);

  return Number.isNaN(parsed) ? undefined : parsed;
});

export const SearchParamBoolean = searchParam(
  Schema.Boolean,
  (value) => firstText(value)?.toLowerCase() === "true",
);

export const searchParamLiteral = <const Literals extends readonly string[]>(
  literals: Literals,
) =>
  searchParam(Schema.Literals(literals), (value) => {
    const text = firstText(value);

    return literals.find((literal) => literal === text);
  });

const replaceText = (text: string, search: string, replacement: string) =>
  text.split(search).join(replacement);

const readListItems = (value: SearchValue) => {
  if (isSearchScalarList(value)) return value.map(String);

  const text = String(value);

  return text === "" ? [] : text.split(LIST_SEPARATOR);
};

export const searchParamList = <Item extends Schema.Top & { Type: string }>(
  item: Item,
) => {
  const isItem = Schema.is(Schema.toType(item));

  return searchParam(
    Schema.mutable(Schema.Array(Schema.toType(item))),
    (value) =>
      readListItems(value)
        .map((listItem) =>
          replaceText(listItem, ESCAPED_LIST_SEPARATOR, LIST_SEPARATOR),
        )
        .filter(isItem),
    (items) =>
      items.map((listItem: string) =>
        replaceText(listItem, LIST_SEPARATOR, ESCAPED_LIST_SEPARATOR),
      ),
  );
};

type SearchParamField = Schema.Top & {
  readonly DecodingServices: never;
  readonly EncodingServices: never;
};

type SearchParamFields = { readonly [key: string]: SearchParamField };

type SearchParamValues<Fields extends SearchParamFields> =
  Schema.Struct<Fields>["Type"];

type SearchParamDefaults<Fields extends SearchParamFields> = {
  readonly [Key in keyof SearchParamValues<Fields>]?: NonNullable<
    SearchParamValues<Fields>[Key]
  >;
};

type SearchParamsState<
  Fields extends SearchParamFields,
  Defaults extends SearchParamDefaults<Fields>,
> = {
  -readonly [
    Key in keyof SearchParamValues<Fields>
  ]-?: Key extends keyof Defaults
    ? NonNullable<SearchParamValues<Fields>[Key]>
    : SearchParamValues<Fields>[Key];
};

export type SearchParamsPatch<State> = {
  [Key in keyof State]?: NonNullable<State[Key]> | null;
};

type SearchParamsHistory = "push" | "replace";

export type SearchParams<State, Search = Partial<State>> = {
  decode: (search: AnySchema) => Search;
  read: (search: AnySchema) => State;
  write: (patch: SearchParamsPatch<State> | null) => Search;
};

export const defineSearchParams = <
  const Fields extends SearchParamFields,
  const Defaults extends SearchParamDefaults<Fields> = Record<never, never>,
>(
  fields: Fields,
  defaults?: Defaults,
) => {
  const schema = Schema.Struct(fields);
  const decode = Schema.decodeUnknownSync(schema);
  const encode = Schema.encodeUnknownSync(schema);
  const keys = Object.keys(fields);
  const defaultValues = new Map(Object.entries(defaults ?? {}));

  type State = SearchParamsState<Fields, Defaults>;

  const read = (search: AnySchema) => {
    const values = new Map(Object.entries(decode(search)));

    // SAFETY: Every key of Fields is assigned its decoded value, or its default when Defaults declares one, which is exactly the State shape.
    return Object.fromEntries(
      keys.map((key) => [key, values.get(key) ?? defaultValues.get(key)]),
    ) as State;
  };

  const write = (patch: SearchParamsPatch<State> | null) => {
    const patchValues = new Map(Object.entries(patch ?? {}));

    const values = Object.fromEntries(
      keys.flatMap((key) => {
        const value = patch === null ? null : patchValues.get(key);

        if (value === undefined) return [];

        const cleared =
          value === null || isEqual(value, defaultValues.get(key));

        return [[key, cleared ? undefined : value]];
      }),
    );

    const encoded = Object.entries(encode(values));

    // SAFETY: Encoding keeps each value's type: lists stay string arrays whose items only escape the list separator.
    return Object.fromEntries(encoded) as SearchParamValues<Fields>;
  };

  const params: SearchParams<State, SearchParamValues<Fields>> = {
    decode,
    read,
    write,
  };

  return params;
};

type SetSearchParams<State> = (
  patch: SearchParamsPatch<State> | null,
  options?: { history?: SearchParamsHistory },
) => void;

export const useSearchParamsState = <State, Search>(
  params: SearchParams<State, Search>,
  { history = "replace" }: { history?: SearchParamsHistory } = {},
) => {
  const navigate = useNavigate();
  const state = params.read(useSearch({ strict: false }));

  const setState: SetSearchParams<State> = (patch, options) => {
    void navigate({
      to: ".",
      search: (current) => ({ ...current, ...params.write(patch) }),
      replace: (options?.history ?? history) === "replace",
      resetScroll: false,
      hash: true,
      state: true,
    });
  };

  return [state, setState] as const;
};
