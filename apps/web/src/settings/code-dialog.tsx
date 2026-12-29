import { type CustomCode, maximumCodeLength } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import {
  Actions,
  Button,
  Dialog,
  HelpText,
  InputField,
  TextAreaField,
} from "../components/index.ts";
import { useCodeLimitError } from "./code-limit.ts";

type Props = {
  language: string;
  code: CustomCode;
  /** The characters of every piece of the language, this one included. */
  used: number;
  onChange: (values: Partial<CustomCode>) => void;
  onClose: () => void;
};

/** Every change goes straight to the list, so that closing by any means never loses what was typed. */
export function CodeDialog({ language, code, used, onChange, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const written = (value: number) => value.toLocaleString(i18n.language);
  const limitError = useCodeLimitError(language, used);
  return (
    <Dialog title={language} size="large" onClose={onClose}>
      <form method="dialog" className="flex flex-col gap-4">
        <InputField
          label={t("customCode.name")}
          value={code.name}
          maxLength={100}
          onChange={(event) => onChange({ name: event.target.value })}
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
          value={code.content}
          onChange={(event) => onChange({ content: event.target.value })}
        />
        <Actions>
          <HelpText>{t("customCode.saveHelp")}</HelpText>
          {/* Over the limit it still closes: it is the settings that cannot be saved. */}
          <Button type="submit" variant="primary" formNoValidate>
            {t("customCode.done")}
          </Button>
        </Actions>
      </form>
    </Dialog>
  );
}
