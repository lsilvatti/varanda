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

type Props = {
  language: string;
  code: CustomCode;
  onChange: (values: Partial<CustomCode>) => void;
  onClose: () => void;
};

/** Every change goes straight to the list, so that closing by any means never loses what was typed. */
export function CodeDialog({ language, code, onChange, onClose }: Props) {
  const { t } = useTranslation();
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
          maxLength={maximumCodeLength}
          value={code.content}
          onChange={(event) => onChange({ content: event.target.value })}
        />
        <Actions>
          <HelpText>{t("customCode.saveHelp")}</HelpText>
          <Button type="submit" variant="primary">
            {t("customCode.done")}
          </Button>
        </Actions>
      </form>
    </Dialog>
  );
}
