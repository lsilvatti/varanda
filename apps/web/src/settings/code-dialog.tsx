import { type CustomCode, maximumCodeLength } from "@varanda/contract";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Actions,
  Button,
  ConfirmDialog,
  Dialog,
  HelpText,
  InputField,
  TextAreaField,
} from "../components/index.ts";
import { useCodeLimitError } from "./code-limit.ts";

type Props = {
  language: string;
  code: CustomCode;
  /** The characters of the other pieces of the language. */
  usedByOthers: number;
  onApply: (code: CustomCode) => void;
  onCancel: () => void;
  /** Tells whether there is typed code that leaving the screen would lose. */
  onTypedChange?: ((hasTypedCode: boolean) => void) | undefined;
};

/** Holds what is typed until it is applied. Leaving in any other way discards it. */
export function CodeDialog({
  language,
  code,
  usedByOthers,
  onApply,
  onCancel,
  onTypedChange,
}: Props) {
  const { t, i18n } = useTranslation();
  const [values, setValues] = useState({ name: code.name, content: code.content });
  const [isAsking, setIsAsking] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const hasTypedCode = values.content !== code.content;
  const used = usedByOthers + values.content.length;
  const written = (value: number) => value.toLocaleString(i18n.language);
  const limitError = useCodeLimitError(language, used);
  const change = (changed: Partial<CustomCode>) =>
    setValues((current) => ({ ...current, ...changed }));

  useEffect(() => {
    onTypedChange?.(hasTypedCode);
    return () => onTypedChange?.(false);
  }, [hasTypedCode, onTypedChange]);

  // Closed by the browser, which then returns the focus to where it was.
  const close = (value?: "apply") => form.current?.closest("dialog")?.close(value);
  const cancel = () => (hasTypedCode ? setIsAsking(true) : close());

  return (
    <>
      <Dialog
        title={language}
        size="large"
        onClose={(value) => (value === "apply" ? onApply(values) : onCancel())}
        // Stopped at the key, because browsers do not let a second Escape be refused later.
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          cancel();
        }}
        // What asks to close without a key, such as the back gesture of a phone.
        onCancel={(event) => {
          event.preventDefault();
          cancel();
        }}
      >
        <form
          ref={form}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            close("apply");
          }}
        >
          <InputField
            label={t("customCode.name")}
            value={values.name}
            maxLength={100}
            onChange={(event) => change({ name: event.target.value })}
          />
          <TextAreaField
            label={t("customCode.content")}
            className="h-[50dvh]"
            spellCheck={false}
            help={t("customCode.used", {
              language,
              used: written(used),
              limit: written(maximumCodeLength),
            })}
            error={limitError}
            value={values.content}
            onChange={(event) => change({ content: event.target.value })}
          />
          <Actions>
            <HelpText>{t("customCode.saveHelp")}</HelpText>
            <Button onClick={cancel}>{t("actions.cancel")}</Button>
            {/* Over the limit it still applies: it is the settings that cannot be saved. */}
            <Button type="submit" variant="primary" formNoValidate>
              {t("customCode.apply")}
            </Button>
          </Actions>
        </form>
      </Dialog>
      {/* Beside the dialog, so that its closing is not taken for the closing of the code. */}
      {isAsking && (
        <ConfirmDialog
          title={t("customCode.confirmDiscard")}
          confirmLabel={t("actions.discard")}
          cancelLabel={t("leave.stay")}
          onCancel={() => setIsAsking(false)}
          onConfirm={() => close()}
        />
      )}
    </>
  );
}
