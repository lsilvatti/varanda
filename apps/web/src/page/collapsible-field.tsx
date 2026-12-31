import type { Block } from "@varanda/contract";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { CheckboxField, HelpText } from "../components/index.ts";

type Props = {
  block: Block;
  onChange: (values: Pick<Block, "isCollapsible">, action: string) => void;
};

/** Whether a Block can be collapsed on the Page. */
export function CollapsibleField({ block, onChange }: Props) {
  const { t } = useTranslation();
  const helpId = useId();
  return (
    <div>
      <CheckboxField
        label={t("block.isCollapsible")}
        checked={block.isCollapsible}
        aria-describedby={helpId}
        onChange={(event) => onChange({ isCollapsible: event.target.checked }, "isCollapsible")}
      />
      <HelpText id={helpId}>{t("block.isCollapsibleHelp")}</HelpText>
    </div>
  );
}
