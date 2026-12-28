import { type CustomCode, maximumCodeLength } from "@varanda/contract";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "../field.tsx";

type Props = {
  language: string;
  code: CustomCode;
  onChange: (values: Partial<CustomCode>) => void;
  onClose: () => void;
};

/** Every change goes straight to the list, so that closing by any means never loses what was typed. */
export function CodeDialog({ language, code, onChange, onClose }: Props) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      aria-label={language}
      onClose={onClose}
      className="varanda-dialog m-auto w-full max-w-4xl rounded-3xl border-0 bg-panel p-6 text-ink"
    >
      <form method="dialog" className="flex flex-col gap-4">
        <Field id="code-name" label={t("customCode.name")}>
          <input
            id="code-name"
            value={code.name}
            maxLength={100}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </Field>
        <Field id="code-content" label={t("customCode.content")}>
          <textarea
            id="code-content"
            className="h-[50dvh]"
            spellCheck={false}
            maxLength={maximumCodeLength}
            value={code.content}
            onChange={(event) => onChange({ content: event.target.value })}
          />
        </Field>
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
          <p className="text-muted text-sm">{t("customCode.saveHelp")}</p>
          <button type="submit" className="bg-primary text-on-primary">
            {t("customCode.done")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
