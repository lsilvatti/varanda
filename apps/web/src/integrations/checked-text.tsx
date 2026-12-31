import { type ComponentProps, useEffect, useRef, useState } from "react";
import { InputField, TextAreaField } from "../components/index.ts";
import { afterPress } from "../page/checked-fields.tsx";

/** For names, paths and expressions, which a keyboard of a phone would otherwise correct. */
export const asCode = {
  autoCapitalize: "none",
  autoComplete: "off",
  autoCorrect: "off",
  spellCheck: false,
} as const;

/**
 * Keeps a form with a problem from being sent, but says what it is only once the field was left or
 * the form was tried, so that nobody is corrected while still typing.
 */
function useChecked<Control extends HTMLInputElement | HTMLTextAreaElement>(
  problem: string | undefined,
) {
  const control = useRef<Control>(null);
  const [isChecked, setIsChecked] = useState(false);
  // On every render, because the field clears it when it stops showing an error.
  useEffect(() => control.current?.setCustomValidity(problem ?? ""));
  return {
    ref: control,
    error: isChecked ? problem : undefined,
    onInvalid: () => setIsChecked(true),
    onBlur: ({ target }: { target: Control }) => {
      // It keeps the focus when the window loses it, as when going to copy something elsewhere.
      if (document.activeElement !== target) afterPress(() => setIsChecked(true));
    },
  };
}

type Checked<Props> = Omit<Props, "error" | "ref" | "onBlur" | "onInvalid"> & {
  problem: string | undefined;
};

export const CheckedInput = ({ problem, ...props }: Checked<ComponentProps<typeof InputField>>) => (
  <InputField {...props} {...useChecked<HTMLInputElement>(problem)} />
);

export const CheckedTextArea = ({
  problem,
  ...props
}: Checked<ComponentProps<typeof TextAreaField>>) => (
  <TextAreaField rows={2} {...props} {...useChecked<HTMLTextAreaElement>(problem)} />
);
