import { type ComponentProps, type ReactNode, useEffect, useId } from "react";
import { classes } from "./classes.ts";
import { ErrorText, HelpText } from "./text.tsx";

type Labels = {
  label: string;
  help?: string | undefined;
  /** What is wrong with the value, if anything. */
  error?: string | undefined;
};

type Control = {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid"?: true;
};

type FieldProps = Labels & {
  className?: string;
  /** Give the control these attributes, which connect it to its label, help and error. */
  children: (control: Control) => ReactNode;
};

/** A label, help and error around any control. The fields below cover the usual ones. */
export function Field({ label, help, error, className, children }: FieldProps) {
  const id = useId();
  const helpId = `${id}help`;
  const errorId = `${id}error`;

  // So that the form does not submit, and the browser leads to the control instead.
  useEffect(() => {
    // An input, a select or a textarea. Anything else has no validity to set.
    const control = document.getElementById(id) as HTMLInputElement | null;
    if (!error || !control?.setCustomValidity) return;
    control.setCustomValidity(error);
    return () => control.setCustomValidity("");
  }, [id, error]);

  return (
    <div className={classes("varanda-field", className)}>
      <label htmlFor={id} className="varanda-label">
        {label}
      </label>
      {children({
        id,
        "aria-describedby": idList(help && helpId, error && errorId),
        // Left out without an error, so that it does not undo what a screen says.
        ...(error && { "aria-invalid": true }),
      })}
      {error && <ErrorText id={errorId}>{error}</ErrorText>}
      {help && <HelpText id={helpId}>{help}</HelpText>}
    </div>
  );
}

const idList = (...ids: (string | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

/** A screen may describe a control with more than its own help and error. */
export const connected = (control: Control, ownDescription: string | undefined) => ({
  ...control,
  "aria-describedby": idList(control["aria-describedby"], ownDescription),
});

/** Any one-line input: text, password, number, time, color, range, file and so on. */
export const InputField = ({
  label,
  help,
  error,
  className,
  ...props
}: ComponentProps<"input"> & Labels) => (
  <Field label={label} help={help} error={error}>
    {(control) => (
      <input
        {...props}
        {...connected(control, props["aria-describedby"])}
        className={classes("varanda-input", className)}
      />
    )}
  </Field>
);

export const SelectField = ({
  label,
  help,
  error,
  className,
  ...props
}: ComponentProps<"select"> & Labels) => (
  <Field label={label} help={help} error={error}>
    {(control) => (
      <select
        {...props}
        {...connected(control, props["aria-describedby"])}
        className={classes("varanda-input", className)}
      />
    )}
  </Field>
);

export const TextAreaField = ({
  label,
  help,
  error,
  className,
  ...props
}: ComponentProps<"textarea"> & Labels) => (
  <Field label={label} help={help} error={error}>
    {(control) => (
      <textarea
        {...props}
        {...connected(control, props["aria-describedby"])}
        className={classes("varanda-input", className)}
      />
    )}
  </Field>
);

export const CheckboxField = ({
  label,
  className,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { label: string }) => (
  <label className={classes("varanda-checkbox", className)}>
    <input {...props} type="checkbox" />
    {label}
  </label>
);
