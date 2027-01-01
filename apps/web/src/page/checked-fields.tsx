import {
  type ChangeEventHandler,
  type ComponentProps,
  createContext,
  useContext,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { InputField } from "../components/index.ts";
import { isName, isWebAddress } from "./page-changes.ts";

/** Whether the panel points out what is missing, also in fields nobody has been to yet. */
export const IsComplaining = createContext(false);

type Props = {
  label: string;
  help?: string | undefined;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
};

export function NameField(props: Props) {
  const { t } = useTranslation();
  return (
    <CheckedField
      {...props}
      required
      maxLength={100}
      problem={isName(props.value) ? undefined : t("fields.nameNeeded")}
    />
  );
}

type AddressProps = Props & {
  help?: string;
  /** Shown while the field is empty, and in its error. */
  example: string;
  required?: boolean;
};

export function AddressField({ example, required = false, ...props }: AddressProps) {
  const { t } = useTranslation();
  const isAccepted = isWebAddress(props.value) || (props.value === "" && !required);
  return (
    <CheckedField
      {...props}
      type="url"
      required={required}
      maxLength={2048}
      placeholder={example}
      problem={
        isAccepted
          ? undefined
          : t(required ? "fields.addressNeeded" : "fields.addressOrNothing", { example })
      }
    />
  );
}

type CheckedProps = Omit<ComponentProps<typeof InputField>, "error"> & {
  problem: string | undefined;
};

/** Says what is wrong once the field was left, so that nobody is corrected while still typing. */
function CheckedField({ problem, ...props }: CheckedProps) {
  const isComplaining = useContext(IsComplaining);
  const [wasLeft, setWasLeft] = useState(false);
  return (
    <InputField
      {...props}
      error={wasLeft || isComplaining ? problem : undefined}
      onBlur={({ target }) => {
        // It keeps the focus when the window loses it, as when going to copy an address elsewhere.
        if (document.activeElement !== target) afterPress(() => setWasLeft(true));
      }}
    />
  );
}

/** Waits for a press to end. An error pushes what is below it, and a button that moves is missed. */
export function afterPress(run: () => void) {
  if (!document.querySelector(":active")) return run();
  const waiting = new AbortController();
  // On touch the field is left only after "pointerup", during the mouse events that follow it.
  for (const end of ["pointerup", "pointercancel", "mouseup"]) {
    window.addEventListener(
      end,
      () => {
        waiting.abort();
        // After the click, which comes right behind.
        setTimeout(run);
      },
      { signal: waiting.signal },
    );
  }
}
