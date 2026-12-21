import { useState, type ChangeEvent, type FormEvent } from "react";
import { Predicate } from "effect";
import { omit, pick } from "es-toolkit";

type SchemaIssue = {
  readonly message: string;
  readonly path?:
    | ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>
    | undefined;
};

type SchemaResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<SchemaIssue> };

type FormSchema<Values, Output> = {
  readonly "~standard": {
    readonly validate: (
      value: Values,
    ) => SchemaResult<Output> | Promise<SchemaResult<Output>>;
  };
};

type FormValues = Readonly<Record<string, string | undefined>>;

type FieldMessages = Readonly<Record<string, string | undefined>>;

type FormState<Values> = {
  values: Values;
  errors: FieldMessages;
  isSubmitted: boolean;
};

const fieldMessagesFromIssues = (issues: ReadonlyArray<SchemaIssue>) => {
  const messages: Record<string, string | undefined> = {};

  for (const { message, path } of issues) {
    const [name] = path ?? [];

    if (path?.length === 1 && Predicate.isString(name))
      messages[name] ??= message;
  }

  return messages;
};

const focusFirstInvalidField = (
  form: HTMLFormElement,
  errors: FieldMessages,
) => {
  for (const element of form.elements) {
    if (element instanceof HTMLInputElement && element.name in errors) {
      element.focus();

      return;
    }
  }
};

export const useSchemaForm = <Values extends FormValues, Output>({
  schema,
  initialValues,
}: {
  schema: FormSchema<Values, Output>;
  initialValues: Values;
}) => {
  const [state, setState] = useState<FormState<Values>>({
    values: initialValues,
    errors: {},
    isSubmitted: false,
  });

  const validate = (values: Values) => {
    const result = schema["~standard"].validate(values);

    if (result instanceof Promise)
      throw new TypeError("Form schemas must validate synchronously");

    return result;
  };

  const change = (
    changes: FormValues,
    revalidate: "always" | "afterSubmit" | "never",
  ) => {
    setState((previous) => {
      const values = { ...previous.values, ...changes };

      const shouldRevalidate =
        revalidate === "always" ||
        (revalidate === "afterSubmit" && previous.isSubmitted);

      if (!shouldRevalidate) return { ...previous, values };

      const changedNames = Object.keys(changes);
      const { issues } = validate(values);

      return {
        ...previous,
        values,
        errors: {
          ...omit(previous.errors, changedNames),
          ...pick(fieldMessagesFromIssues(issues ?? []), changedNames),
        },
      };
    });
  };

  const setValues = (
    changes: Partial<Values>,
    { validate: validateChanged = false }: { validate?: boolean } = {},
  ) => {
    change(changes, validateChanged ? "always" : "never");
  };

  const field = <Name extends keyof Values & string>(name: Name) => ({
    name,
    value: state.values[name] ?? "",
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      change({ [name]: event.target.value }, "afterSubmit");
    },
  });

  const handleSubmit =
    (onValid: (output: Output) => void | Promise<void>) =>
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const result = validate(state.values);
      const errors = fieldMessagesFromIssues(result.issues ?? []);

      setState((previous) => ({ ...previous, errors, isSubmitted: true }));

      if (result.issues) {
        focusFirstInvalidField(event.currentTarget, errors);

        return;
      }

      void onValid(result.value);
    };

  const reset = () => {
    setState({ values: initialValues, errors: {}, isSubmitted: false });
  };

  return {
    values: state.values,
    errors: state.errors,
    field,
    setValues,
    handleSubmit,
    reset,
  };
};
