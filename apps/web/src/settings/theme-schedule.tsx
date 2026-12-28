import {
  maximumThemeChanges,
  minimumThemeChanges,
  type Theme,
  type ThemeChange,
  type ThemeId,
} from "@varanda/contract";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ErrorText, HelpText, Icon, InputField, SelectField } from "../components/index.ts";
import { resolveTheme } from "../theme/current-theme.ts";
import { addedTo, type ChangeRow, hasRepeatedTime, moved, sortedByTime } from "./theme-changes.ts";
import type { ThemeOption } from "./theme-options.ts";
import { ThemePreview } from "./theme-preview.tsx";

type Props = {
  rows: ChangeRow[];
  options: ThemeOption[];
  themes: Theme[];
  onChange: (rows: ChangeRow[]) => void;
};

export function ThemeSchedule({ rows, options, themes, onChange }: Props) {
  const { t } = useTranslation();
  const addedKey = useRef<number>(undefined);
  const [draggedKey, setDraggedKey] = useState<number>();

  function add() {
    const key = Math.max(...rows.map((row) => row.key)) + 1;
    addedKey.current = key;
    onChange(sortedByTime([...rows, { ...addedTo(rows), key }]));
  }
  const update = (key: number, values: Partial<ThemeChange>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...values } : row)));

  function move(key: number, to: number) {
    const from = rows.findIndex((row) => row.key === key);
    if (to !== from && to >= 0 && to < rows.length) onChange(moved(rows, from, to));
  }

  useEffect(() => {
    if (draggedKey === undefined) return;
    // On the window, because the block under the pointer changes place in the document.
    const onMove = ({ clientX, clientY }: PointerEvent) => {
      const block = document.elementFromPoint(clientX, clientY)?.closest("[data-change]");
      if (block) move(draggedKey, Number(block.getAttribute("data-change")));
    };
    const onEnd = () => setDraggedKey(undefined);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  });

  return (
    <>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(({ key, startsAt, themeId }, index) => (
          <li
            key={key}
            data-change={index}
            className={`relative flex flex-col gap-3 rounded-[var(--varanda-panel-radius)] border-2 bg-panel p-3 ${key === draggedKey ? "border-primary shadow-lg" : "border-line"}`}
          >
            {rows.length > minimumThemeChanges && (
              <Button
                shape="round"
                className="absolute -top-3 -right-3 z-10 size-9 min-h-0"
                aria-label={t("theme.removeChange", { time: startsAt })}
                onClick={() => onChange(rows.filter((row) => row.key !== key))}
              >
                <Icon name="remove" />
              </Button>
            )}
            <button
              type="button"
              className={`touch-none rounded-xl p-0 text-left ${key === draggedKey ? "cursor-grabbing" : "cursor-grab"}`}
              aria-label={t("theme.moveChange", { time: startsAt })}
              aria-describedby="changes-help"
              onPointerDown={(event) => event.button === 0 && setDraggedKey(key)}
              onKeyDown={(event) => {
                const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
                if (!step) return;
                event.preventDefault();
                move(key, index + step);
              }}
            >
              <ThemePreview {...resolveTheme(themeId, themes)} />
            </button>
            <InputField
              label={t("theme.startsAt")}
              ref={(input) => {
                if (!input || addedKey.current !== key) return;
                addedKey.current = undefined;
                input.focus();
              }}
              type="time"
              required
              value={startsAt}
              onChange={(event) => update(key, { startsAt: event.target.value })}
              onBlur={() => {
                const sorted = sortedByTime(rows);
                // Leaving a field without reordering anything is not a change.
                if (sorted.some((row, place) => row !== rows[place])) onChange(sorted);
              }}
            />
            <SelectField
              label={t("theme.title")}
              value={themeId}
              onChange={(event) => update(key, { themeId: event.target.value as ThemeId })}
            >
              {options.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectField>
          </li>
        ))}
        {rows.length < maximumThemeChanges && (
          <li className="flex items-center justify-center sm:justify-start">
            <Button
              shape="round"
              className="size-14"
              aria-label={t("theme.addChange")}
              onClick={add}
            >
              <Icon name="add" />
            </Button>
          </li>
        )}
      </ul>
      <HelpText id="changes-help">
        {t("theme.changesHelp", { minimumThemeChanges, maximumThemeChanges })}
      </HelpText>
      {hasRepeatedTime(rows) && <ErrorText>{t("theme.repeatedTime")}</ErrorText>}
    </>
  );
}
