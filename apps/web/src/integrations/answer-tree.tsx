import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Tree, type TreeNode } from "../components/index.ts";
import { expressionAt, type Steps } from "./answer-picking.ts";

/** What was chosen in an answer. An object only opens, so it is never one. */
export type Choice = { steps: Steps; value: unknown };

type Props = {
  /** Of the route, which every expression starts with. */
  name: string;
  json: unknown;
  /** The expression of the list's rows, whose array is marked. */
  rows: string | undefined;
  onChoose: (choice: Choice) => void;
};

// Little enough for a phone to draw. Items of one array are alike.
const maximumShownItems = 20;
const maximumShownFields = 100;
const maximumShownLength = 80;

/** An answer as a tree, in which values and arrays are chosen for the expressions. */
export function AnswerTree({ name, json, rows, onChoose }: Props) {
  const { t } = useTranslation();

  function nodeOf(label: string, value: unknown, steps: Steps): TreeNode {
    const id = expressionAt(steps);
    const choose = () => onChoose({ steps, value });
    if (value === null || typeof value !== "object") {
      const text = JSON.stringify(value);
      const isLong = text.length > maximumShownLength;
      const shown = isLong ? `${text.slice(0, maximumShownLength)}…` : text;
      return { id, label, value: shown, onActivate: choose };
    }

    const isArray = Array.isArray(value);
    const entries: [string | number, unknown][] = isArray
      ? value.map((item, index) => [index, item])
      : Object.entries(value);
    const maximum = isArray ? maximumShownItems : maximumShownFields;
    const count = entries.length;
    return {
      id,
      label,
      value: t(`integrations.editor.picker.${isArray ? "items" : "fields"}`, { count }),
      mark: id === rows ? t("integrations.editor.picker.isList") : undefined,
      onActivate: isArray ? choose : undefined,
      children: () => {
        const children = entries
          .slice(0, maximum)
          .map(([key, child]) => nodeOf(String(key), child, [...steps, key]));
        if (count <= maximum) return children;
        const more = t("integrations.editor.picker.more", { count: count - maximum });
        return [...children, { id: `${id} more`, label: more }];
      },
    };
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="varanda-label">{t("integrations.editor.test.fieldsIn", { name })}</p>
      <Tree
        // A renamed route starts over, with its first item open.
        key={name}
        label={t("integrations.editor.test.fieldsIn", { name })}
        nodes={[nodeOf(name, json, [name])]}
      />
    </div>
  );
}

/** Undefined when it is not JSON, which can say everything else. */
function jsonIn(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export const useJson = (text: string) => useMemo(() => jsonIn(text), [text]);
