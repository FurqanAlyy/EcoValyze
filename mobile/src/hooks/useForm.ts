import { useRef, useState } from 'react';

import { useRequest } from './useRequest';

type Errors<Values> = Partial<Record<keyof Values, string>>;
type Focusable = { focus: () => void };

type FormOptions<Values> = {
  initialValues: Values;
  /** Lists fields in screen order, so the first error gets the focus. */
  validate: (values: Values) => Errors<Values>;
};

/** Shows errors on the first submit, then updates them as the user corrects each field. */
export function useForm<Values extends Record<string, string>>({
  initialValues,
  validate,
}: FormOptions<Values>) {
  const [values, setValues] = useState(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors<Values>>({});
  const [formError, setFormError] = useState<string>();
  const inputs = useRef<Partial<Record<keyof Values, Focusable | null>>>({});
  const { loading, run } = useRequest();

  const localErrors: Errors<Values> = submitted ? validate(values) : {};

  function setValue(name: keyof Values, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    setServerErrors((current) => ({ ...current, [name]: undefined }));
    setFormError(undefined);
  }

  function focus(name: keyof Values) {
    inputs.current[name]?.focus();
  }

  /** Props for a TextField or CodeField. */
  function field(name: keyof Values) {
    return {
      value: values[name],
      // The server's message goes first. It clears as soon as the field changes.
      error: serverErrors[name] ?? localErrors[name],
      onChangeText: (value: string) => setValue(name, value),
      ref: (input: Focusable | null) => {
        inputs.current[name] = input;
      },
    };
  }

  /** For an error the server found in one field. It clears when that field changes. */
  function setFieldError(name: keyof Values, message: string) {
    setServerErrors((current) => ({ ...current, [name]: message }));
    focus(name);
  }

  async function submit<T>(
    request: (values: Values) => Promise<T>,
    onResult: (result: T) => void | Promise<void>,
  ) {
    setSubmitted(true);
    setFormError(undefined);
    const found = validate(values);
    const firstInvalid = Object.keys(values).find((name) => found[name] !== undefined);
    if (firstInvalid !== undefined) {
      focus(firstInvalid);
      return;
    }
    await run(() => request(values), onResult);
  }

  function reset(next: Values) {
    setValues(next);
    setSubmitted(false);
    setServerErrors({});
    setFormError(undefined);
  }

  return {
    values,
    submitted,
    loading,
    formError,
    setFormError,
    setFieldError,
    setValue,
    field,
    focus,
    submit,
    reset,
  };
}
