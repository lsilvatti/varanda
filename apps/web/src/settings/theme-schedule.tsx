import {
  maximumThemeChanges,
  minimumThemeChanges,
  type Theme,
  type ThemeChange,
  type ThemeChoice,
  type ThemeId,
} from "@varanda/contract";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { chooseTheme } from "../api.ts";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import { Icon } from "../icon.tsx";
import { resolveTheme } from "../theme/current-theme.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { addedTo, moved, sortedByTime } from "./theme-changes.ts";
import { ThemePreview } from "./theme-preview.tsx";

type Props = {
  choice: ThemeChoice;
  options: { id: ThemeId; name: string }[];
  themes: Theme[];
};

const roundButtonStyle =
  "flex min-h-0 items-center justify-center rounded-full border border-control px-0";

/** Saved with a button, because a time is typed in steps and passes through others on the way. */
export function ThemeSchedule({ choice, options, themes }: Props) {
  const { t } = useTranslation();
  const save = useAppearanceChange(chooseTheme);
  const nextKey = useRef(choice.changes.length);
  const addedKey = useRef<number>(undefined);
  const [rows, setRows] = useState(() => choice.changes.map((change, key) => ({ ...change, key })));
  const [draggedKey, setDraggedKey] = useState<number>();
  const isRepeated = new Set(rows.map(({ startsAt }) => startsAt)).size < rows.length;

  function edit(edited: typeof rows) {
    setRows(edited);
    // What was said about the previous version no longer applies.
    save.reset();
  }
  function add() {
    const key = nextKey.current++;
    addedKey.current = key;
    edit(sortedByTime([...rows, { ...addedTo(rows), key }]));
  }
  const update = (key: number, values: Partial<ThemeChange>) =>
    edit(rows.map((row) => (row.key === key ? { ...row, ...values } : row)));

  function move(key: number, to: number) {
    const from = rows.findIndex((row) => row.key === key);
    if (to !== from && to >= 0 && to < rows.length) edit(moved(rows, from, to));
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
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        // Enter submits without leaving the field, which is when the order is usually corrected.
        const sorted = sortedByTime(rows);
        setRows(sorted);
        const changes = sorted.map(({ startsAt, themeId }) => ({ startsAt, themeId }));
        save.mutate({ ...choice, changes });
      }}
    >
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(({ key, startsAt, themeId }, index) => (
          <li
            key={key}
            data-change={index}
            className={`relative flex flex-col gap-3 rounded-2xl border-2 bg-panel p-3 ${key === draggedKey ? "border-primary shadow-lg" : "border-line"}`}
          >
            {rows.length > minimumThemeChanges && (
              <button
                type="button"
                className={`${roundButtonStyle} absolute -top-3 -right-3 z-10 size-9`}
                aria-label={t("theme.removeChange", { time: startsAt })}
                onClick={() => edit(rows.filter((row) => row.key !== key))}
              >
                <Icon>
                  <path d="M5 12h14" />
                </Icon>
              </button>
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
            <Field id={`change-${key}-time`} label={t("theme.startsAt")}>
              <input
                ref={(input) => {
                  if (!input || addedKey.current !== key) return;
                  addedKey.current = undefined;
                  input.focus();
                }}
                id={`change-${key}-time`}
                type="time"
                required
                value={startsAt}
                onChange={(event) => update(key, { startsAt: event.target.value })}
                onBlur={() => setRows(sortedByTime)}
              />
            </Field>
            <Field id={`change-${key}-theme`} label={t("theme.title")}>
              <select
                id={`change-${key}-theme`}
                value={themeId}
                onChange={(event) => update(key, { themeId: event.target.value as ThemeId })}
              >
                {options.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
          </li>
        ))}
        {rows.length < maximumThemeChanges && (
          <li className="flex items-center justify-center sm:justify-start">
            <button
              type="button"
              className={`${roundButtonStyle} size-14`}
              aria-label={t("theme.addChange")}
              onClick={add}
            >
              <Icon>
                <path d="M12 5v14M5 12h14" />
              </Icon>
            </button>
          </li>
        )}
      </ul>
      <small id="changes-help" className="text-muted text-sm">
        {t("theme.changesHelp", { minimumThemeChanges, maximumThemeChanges })}
      </small>
      {isRepeated && (
        <p role="alert" className="text-error">
          {t("theme.repeatedTime")}
        </p>
      )}
      <ErrorMessage error={save.error} />
      {save.isSuccess && <p role="status">{t("theme.changesSaved")}</p>}
      <button type="submit" disabled={isRepeated || save.isPending} className="self-start">
        {t("theme.saveChanges")}
      </button>
    </form>
  );
}
