import {
  maximumThemeChanges,
  minimumThemeChanges,
  type Theme,
  type ThemeChange,
  type ThemeId,
} from "@varanda/contract";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Button, ErrorText, HelpText, Icon, InputField, SelectField } from "../components/index.ts";
import type { Offset } from "../moved.ts";
import { resolveTheme } from "../theme/current-theme.ts";
import { useReorder } from "../use-reorder.ts";
import {
  addedTo,
  type ChangeRow,
  hasRepeatedTime,
  moved,
  sharesItsTime,
  sortedByTime,
} from "./theme-changes.ts";
import type { ThemeOption } from "./theme-options.ts";
import { ThemePreview } from "./theme-preview.tsx";

type Props = {
  rows: ChangeRow[];
  options: ThemeOption[];
  themes: Theme[];
  onChange: (rows: ChangeRow[]) => void;
};

export function ThemeSchedule({ rows, options, themes, onChange }: Props) {
  const { t, i18n } = useTranslation();
  const helpId = useId();
  const errorId = useId();
  const [announcement, setAnnouncement] = useState("");
  const addedKey = useRef<number>(undefined);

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

  /** What tells one change from the others: its Theme, and its time once it has one. */
  function nameOf({ startsAt, themeId }: ThemeChange) {
    const theme = options.find(({ id }) => id === themeId)?.name ?? "";
    return startsAt ? `${theme} (${writtenTime(startsAt, i18n.language)})` : theme;
  }

  /** Whoever drags sees where the change goes. The others are told. */
  function moveAndAnnounce(key: number, to: number) {
    const row = rows.find((row) => row.key === key);
    const place = rows[to];
    if (!row || !place) return;
    move(key, to);
    const name = nameOf({ ...row, startsAt: place.startsAt });
    setAnnouncement(t("theme.changeMoved", { name, place: to + 1 }));
  }

  function moveWithButton(button: HTMLButtonElement, key: number, index: number, offset: Offset) {
    flushSync(() => moveAndAnnounce(key, index + offset));
    // At either end the button is disabled, and the one beside it takes the focus.
    const other = offset === -1 ? button.nextElementSibling : button.previousElementSibling;
    if (!button.disabled) button.focus();
    else if (other instanceof HTMLElement) other.focus();
  }

  const { draggedKey, handleOf } = useReorder(move, moveAndAnnounce);

  return (
    <>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row, index) => {
          const { key, startsAt, themeId } = row;
          const name = nameOf(row);
          const isRepeated = sharesItsTime(row, rows);
          return (
            <li
              key={key}
              data-place={index}
              className={`relative rounded-[var(--varanda-panel-radius)] border-2 bg-panel p-3 ${key === draggedKey ? "border-primary shadow-lg" : "border-line"}`}
            >
              <fieldset className="flex min-w-0 flex-col gap-3">
                <legend className="sr-only">{t("theme.change", { place: index + 1 })}</legend>
                <div className="flex gap-1">
                  <Button
                    shape="square"
                    variant="quiet"
                    className={`varanda-grip ${key === draggedKey ? "cursor-grabbing" : ""}`}
                    aria-label={t("actions.move", { name })}
                    aria-describedby={helpId}
                    {...handleOf(key, index)}
                  >
                    <Icon name="grip" />
                  </Button>
                  <Button
                    shape="square"
                    aria-label={t("theme.moveEarlier", { name })}
                    disabled={index === 0}
                    onClick={(event) => moveWithButton(event.currentTarget, key, index, -1)}
                  >
                    <Icon name="left" />
                  </Button>
                  <Button
                    shape="square"
                    aria-label={t("theme.moveLater", { name })}
                    disabled={index === rows.length - 1}
                    onClick={(event) => moveWithButton(event.currentTarget, key, index, 1)}
                  >
                    <Icon name="right" />
                  </Button>
                  {rows.length > minimumThemeChanges && (
                    <Button
                      shape="square"
                      className="ml-auto"
                      aria-label={t("theme.removeChange", { name })}
                      onClick={() => onChange(rows.filter((row) => row.key !== key))}
                    >
                      <Icon name="close" />
                    </Button>
                  )}
                </div>
                <ThemePreview {...resolveTheme(themeId, themes)} />
                <InputField
                  label={t("theme.startsAt")}
                  ref={(input) => {
                    input?.setCustomValidity(isRepeated ? t("theme.repeatedTime") : "");
                    if (!input || addedKey.current !== key) return;
                    addedKey.current = undefined;
                    input.focus();
                  }}
                  type="time"
                  required
                  aria-invalid={isRepeated || undefined}
                  aria-describedby={isRepeated ? errorId : undefined}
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
              </fieldset>
            </li>
          );
        })}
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
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <HelpText id={helpId}>
        {t("theme.changesHelp", { minimumThemeChanges, maximumThemeChanges })}
      </HelpText>
      {hasRepeatedTime(rows) && <ErrorText id={errorId}>{t("theme.repeatedTime")}</ErrorText>}
    </>
  );
}

const writtenTime = (time: string, language: string) =>
  new Intl.DateTimeFormat(language, { timeStyle: "short", timeZone: "UTC" }).format(
    new Date(`1970-01-01T${time}Z`),
  );
