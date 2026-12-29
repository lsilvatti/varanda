import { type ComponentProps, useId } from "react";
import { classes } from "./classes.ts";
import { HelpText } from "./text.tsx";

type Props<Value extends string> = Omit<ComponentProps<"fieldset">, "onChange"> & {
  label: string;
  help?: string;
  /** A `mark` sets an option apart from the others: seen as a dot, and read after its name. */
  options: { value: Value; label: string; mark?: string | undefined }[];
  value: Value;
  onChange: (value: Value) => void;
};

/** One of a few options, all of them in sight. For more than four, use a `SelectField`. */
export function ChoiceField<Value extends string>(props: Props<Value>) {
  const { label, help, options, value, onChange, className, ...others } = props;
  const id = useId();
  return (
    <fieldset
      {...others}
      aria-describedby={help && id}
      className={classes("varanda-field", className)}
    >
      <legend className="varanda-label">{label}</legend>
      <div className="varanda-choice">
        {options.map((option) => (
          <label key={option.value} className="varanda-choice-option">
            <input
              type="radio"
              name={id}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
            {option.mark && (
              <>
                {" "}
                <span className="varanda-choice-mark">
                  <span className="sr-only">({option.mark})</span>
                </span>
              </>
            )}
          </label>
        ))}
      </div>
      {help && <HelpText id={id}>{help}</HelpText>}
    </fieldset>
  );
}
