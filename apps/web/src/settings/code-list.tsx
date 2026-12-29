import { type CustomCode, codeLength } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  ErrorText,
  HelpText,
  Icon,
  ItemList,
  ItemRow,
  Title,
} from "../components/index.ts";
import { withItemMoved } from "../moved.ts";
import { DeleteButton } from "../shell/index.ts";
import { CodeDialog } from "./code-dialog.tsx";
import { codeLimitId, useCodeLimitError } from "./code-limit.ts";

/** The key tells rows apart while their name and order change. */
export type CodeRow = CustomCode & { key: number };

export const withoutKey = ({ name, content }: CodeRow): CustomCode => ({ name, content });

type Props = {
  language: "css" | "javaScript";
  codes: CodeRow[];
  onChange: (codes: CodeRow[]) => void;
  onTypedChange?: (hasTypedCode: boolean) => void;
};

export function CodeList({ language, codes, onChange, onTypedChange }: Props) {
  const { t } = useTranslation();
  // As it was when opened. A piece just added is in the list only once applied.
  const [open, setOpen] = useState<CodeRow>();
  const title = t(`customCode.${language}`);
  const used = codeLength(codes);
  const limitError = useCodeLimitError(title, used);

  /** `renamed` is the piece being named, whose old name is free for it. */
  function unusedName(renamed?: number) {
    let number = 1;
    while (codes.some(({ key, name }) => key !== renamed && name === `${title} ${number}`))
      number += 1;
    return `${title} ${number}`;
  }

  function add() {
    const key = Math.max(-1, ...codes.map(({ key }) => key)) + 1;
    setOpen({ key, name: unusedName(), content: "" });
  }

  function apply(key: number, { name, content }: CustomCode) {
    const applied = { key, name: name.trim() ? name : unusedName(key), content };
    const isListed = codes.some((code) => code.key === key);
    onChange(
      isListed ? codes.map((code) => (code.key === key ? applied : code)) : [...codes, applied],
    );
    setOpen(undefined);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-72">
          <Title as="h4" size="small">
            {title}
          </Title>
          <HelpText>
            {t(`customCode.${language}Help`)}
            {codes.length > 1 && ` ${t(`customCode.${language}Order`)}`}
          </HelpText>
        </div>
        <Button onClick={add}>{t("customCode.add", { language: title })}</Button>
      </div>
      {/* While a dialog is open, it is the one to say so. */}
      {limitError && !open && (
        <ErrorText id={codeLimitId(language)} tabIndex={-1}>
          {limitError}
        </ErrorText>
      )}
      {codes.length > 0 && (
        <ItemList aria-label={title}>
          {codes.map(({ key, name, content }, index) => (
            <ItemRow key={key} name={name} position={index + 1}>
              <Button
                shape="square"
                aria-label={t("actions.moveUp", { name })}
                disabled={index === 0}
                onClick={() => onChange(withItemMoved(codes, index, -1))}
              >
                <Icon name="up" />
              </Button>
              <Button
                shape="square"
                aria-label={t("actions.moveDown", { name })}
                disabled={index === codes.length - 1}
                onClick={() => onChange(withItemMoved(codes, index, 1))}
              >
                <Icon name="down" />
              </Button>
              <Button
                aria-label={t("customCode.edit", { name })}
                onClick={() => setOpen({ key, name, content })}
              >
                {t("actions.edit")}
              </Button>
              <DeleteButton
                name={name}
                isShort
                onDelete={() => onChange(codes.filter((code) => code.key !== key))}
              />
            </ItemRow>
          ))}
        </ItemList>
      )}
      {open && (
        <CodeDialog
          language={title}
          code={open}
          usedByOthers={codeLength(codes.filter(({ key }) => key !== open.key))}
          onApply={(values) => apply(open.key, values)}
          onCancel={() => setOpen(undefined)}
          onTypedChange={onTypedChange}
        />
      )}
    </div>
  );
}
