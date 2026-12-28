import { type ComponentProps, type ReactNode, useId } from "react";
import { classes } from "./classes.ts";
import { HelpText } from "./text.tsx";

type Labels = {
  label: string;
  help?: string | undefined;
};

type FieldProps = Labels & {
  className?: string;
  /** Give the control these attributes, which connect it to its label and help. */
  children: (control: { id: string; "aria-describedby": string | undefined }) => ReactNode;
};

/** A label and help around any control. The fields below cover the usual ones. */
export function Field({ label, help, className, children }: FieldProps) {
  const id = useId();
  const helpId = `${id}help`;
  return (
    <div className={classes("varanda-field", className)}>
      <label htmlFor={id} className="varanda-label">
        {label}
      </label>
      {children({ id, "aria-describedby": help ? helpId : undefined })}
      {help && <HelpText id={helpId}>{help}</HelpText>}
    </div>
  );
}

/** Any one-line input: text, password, number, time, color, range, file and so on. */
export const InputField = ({
  label,
  help,
  className,
  ...props
}: ComponentProps<"input"> & Labels) => (
  <Field label={label} help={help}>
    {(control) => <input {...props} {...control} className={classes("varanda-input", className)} />}
  </Field>
);

export const SelectField = ({
  label,
  help,
  className,
  ...props
}: ComponentProps<"select"> & Labels) => (
  <Field label={label} help={help}>
    {(control) => (
      <select {...props} {...control} className={classes("varanda-input", className)} />
    )}
  </Field>
);

export const TextAreaField = ({
  label,
  help,
  className,
  ...props
}: ComponentProps<"textarea"> & Labels) => (
  <Field label={label} help={help}>
    {(control) => (
      <textarea {...props} {...control} className={classes("varanda-input", className)} />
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
