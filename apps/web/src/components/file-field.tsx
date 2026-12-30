import { type ComponentProps, type ReactNode, type Ref, type RefObject, useRef } from "react";
import { Button } from "./button.tsx";
import { Field } from "./field.tsx";

type Props = Omit<ComponentProps<"input">, "type"> & {
  label: string;
  help?: string | undefined;
  error?: string | undefined;
  /** Text on the button that opens the file picker. */
  buttonLabel: string;
  /** Name of the chosen file, shown beside or below the controls. */
  fileName?: string | undefined;
  /** Shown before the picker button, such as an image preview. */
  preview?: ReactNode;
  /** Extra controls, such as a button that removes the chosen file. */
  actions?: ReactNode;
  /** The button that opens the picker, for a screen that moves the focus to it. */
  buttonRef?: Ref<HTMLButtonElement>;
};

/** A translated button that opens a visually hidden file input, keeping its label and validation. */
export function FileField({
  label,
  help,
  error,
  buttonLabel,
  fileName,
  preview,
  actions,
  buttonRef,
  className,
  disabled,
  ref,
  ...props
}: Props) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <Field label={label} help={help} error={error} className={className}>
      {(control) => {
        const describedBy =
          [control["aria-describedby"], props["aria-describedby"]].filter(Boolean).join(" ") ||
          undefined;
        return (
          <div className="varanda-file">
            {preview}
            <span className="relative inline-flex max-w-full">
              <input
                {...props}
                {...control}
                aria-describedby={describedBy}
                ref={mergeRefs(input, ref)}
                type="file"
                disabled={disabled}
                tabIndex={-1}
                className="sr-only"
              />
              <Button
                ref={buttonRef}
                disabled={disabled}
                aria-describedby={describedBy}
                onClick={() => input.current?.click()}
              >
                {buttonLabel}
              </Button>
            </span>
            {actions}
            {fileName && <span className="varanda-file-name">{fileName}</span>}
          </div>
        );
      }}
    </Field>
  );
}

function mergeRefs<T>(internal: RefObject<T | null>, external?: Ref<T>) {
  return (node: T | null) => {
    internal.current = node;
    if (typeof external === "function") external(node);
    else if (external) external.current = node;
  };
}
