import type { CustomCode } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DeleteButton } from "../delete-button.tsx";
import { Icon } from "../icon.tsx";
import { withItemMoved } from "../moved.ts";
import { CodeDialog } from "./code-dialog.tsx";

/** The key tells rows apart while their name and order change. */
export type CodeRow = CustomCode & { key: number };

export const withoutKey = ({ name, content }: CodeRow): CustomCode => ({ name, content });

type Props = {
  language: "css" | "javaScript";
  codes: CodeRow[];
  onChange: (codes: CodeRow[]) => void;
};

const buttonStyle = "border border-control";

export function CodeList({ language, codes, onChange }: Props) {
  const { t } = useTranslation();
  const [openKey, setOpenKey] = useState<number>();
  const title = t(`customCode.${language}`);
  const open = codes.find(({ key }) => key === openKey);

  const change = (key: number, values: Partial<CustomCode>) =>
    onChange(codes.map((code) => (code.key === key ? { ...code, ...values } : code)));

  function unusedName() {
    let number = 1;
    while (codes.some(({ name }) => name === `${title} ${number}`)) number += 1;
    return `${title} ${number}`;
  }

  function add() {
    const key = Math.max(-1, ...codes.map(({ key }) => key)) + 1;
    onChange([...codes, { key, name: unusedName(), content: "" }]);
    setOpenKey(key);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-72">
          <h4 className="font-semibold">{title}</h4>
          <p className="text-muted text-sm">{t(`customCode.${language}Help`)}</p>
        </div>
        <button type="button" className={buttonStyle} onClick={add}>
          {t("customCode.add", { language: title })}
        </button>
      </div>
      {codes.length > 0 && (
        <ol aria-label={title} className="flex flex-col">
          {codes.map(({ key, name }, index) => (
            <li
              key={key}
              className="flex flex-wrap items-center gap-2 border-line border-t py-2.5 [&>button]:border [&>button]:border-control"
            >
              <span aria-hidden="true" className="w-6 text-muted tabular-nums">
                {index + 1}
              </span>
              {/* On a phone, the name takes the rest of the line and the buttons go below. */}
              <span className="min-w-0 basis-[calc(100%-2rem)] break-words font-medium sm:mr-auto sm:basis-auto">
                {name}
              </span>
              <button
                type="button"
                aria-label={t("actions.moveUp", { name })}
                disabled={index === 0}
                onClick={() => onChange(withItemMoved(codes, index, -1))}
              >
                <Icon>
                  <path d="m6 14 6-6 6 6" />
                </Icon>
              </button>
              <button
                type="button"
                aria-label={t("actions.moveDown", { name })}
                disabled={index === codes.length - 1}
                onClick={() => onChange(withItemMoved(codes, index, 1))}
              >
                <Icon>
                  <path d="m6 10 6 6 6-6" />
                </Icon>
              </button>
              <button
                type="button"
                aria-label={t("customCode.edit", { name })}
                onClick={() => setOpenKey(key)}
              >
                {t("actions.edit")}
              </button>
              <DeleteButton
                name={name}
                isShort
                disabled={false}
                onDelete={() => onChange(codes.filter((code) => code.key !== key))}
              />
            </li>
          ))}
        </ol>
      )}
      {open && (
        <CodeDialog
          language={title}
          code={open}
          onChange={(values) => change(open.key, values)}
          onClose={() => {
            if (!open.name.trim()) change(open.key, { name: unusedName() });
            setOpenKey(undefined);
          }}
        />
      )}
    </div>
  );
}
