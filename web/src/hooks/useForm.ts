import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

import { useRequest } from './useRequest';

type FormValues = Record<string, string | readonly string[]>;
type Errors<Values> = Partial<Record<keyof Values, string>>;
type Focusable = { focus: () => void };

type FormOptions<Values> = {
  initialValues: Values;
  /** Lists fields in page order, so the first error gets the focus. */
  validate: (values: Values) => Errors<Values>;
  /** To keep the values outside the page, such as between the steps of a form. */
  onChange?: (values: Values) => void;
  /** Found before this page opened. The first one gets the focus. */
  initialErrors?: Errors<Values>;
};

/**
 * Shows errors on the first submit, then updates them as the user corrects each field. The same
 * rules as in the mobile app.
 */
export function useForm<Values extends FormValues>({
  initialValues,
  validate,
  onChange,
  initialErrors = {},
}: FormOptions<Values>) {
  const [values, setValues] = useState(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors<Values>>(initialErrors);
  const [formError, setFormError] = useState<string>();
  const inputs = useRef<Partial<Record<keyof Values, Focusable | null>>>({});
  const { loading, run } = useRequest();

  const localErrors: Errors<Values> = submitted ? validate(values) : {};

  function setValue<Name extends keyof Values>(name: Name, value: Values[Name]) {
    const next = { ...values, [name]: value };
    setValues(next);
    onChange?.(next);
    setServerErrors((current) => ({ ...current, [name]: undefined }));
    setFormError(undefined);
  }

  /** In page order, so the focus goes to the first one. */
  function focusFirst(errors: Errors<Values>): boolean {
    const first = Object.keys(values).find((name) => errors[name] !== undefined);
    if (first === undefined) return false;
    inputs.current[first]?.focus();
    return true;
  }

  const focusInitialError = useEffectEvent(() => focusFirst(initialErrors));
  useLayoutEffect(() => {
    focusInitialError();
  }, []);

  /** Props for a field. */
  function field<Name extends keyof Values>(name: Name) {
    return {
      value: values[name],
      // The server's message goes first. It clears as soon as the field changes.
      error: serverErrors[name] ?? localErrors[name],
      onChange: (value: Values[Name]) => setValue(name, value),
      ref: (input: Focusable | null) => {
        inputs.current[name] = input;
      },
    };
  }

  /** For what the server found. Each error clears when that field changes. */
  function setFieldErrors(errors: Errors<Values>) {
    setServerErrors((current) => ({ ...current, ...errors }));
    focusFirst(errors);
  }

  async function submit<T>(
    request: (values: Values) => Promise<T>,
    onResult: (result: T) => void | Promise<void>,
  ) {
    setSubmitted(true);
    setFormError(undefined);
    if (focusFirst(validate(values))) return;
    await run(() => request(values), onResult);
  }

  return { values, loading, formError, setFormError, setFieldErrors, field, submit };
}
