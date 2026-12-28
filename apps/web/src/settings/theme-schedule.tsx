import {
  maximumThemeChanges,
  minimumThemeChanges,
  type Theme,
  type ThemeChange,
  type ThemeChoice,
  type ThemeId,
} from "@varanda/contract";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { chooseTheme } from "../api.ts";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import { Icon } from "../icon.tsx";
import { resolveTheme } from "../theme/current-theme.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { timeAfter } from "./next-change.ts";
import { ThemePreview } from "./theme-preview.tsx";

type Props = {
  choice: ThemeChoice;
  options: { id: ThemeId; name: string }[];
  themes: Theme[];
};

const iconButtonStyle = "flex size-11 items-center justify-center border border-control px-0";

/** Saved with a button, because a time is typed in steps and passes through others on the way. */
export function ThemeSchedule({ choice, options, themes }: Props) {
  const { t } = useTranslation();
  const save = useAppearanceChange(chooseTheme);
  const nextKey = useRef(choice.changes.length);
  const [rows, setRows] = useState(() => choice.changes.map((change, key) => ({ ...change, key })));
  const isRepeated = new Set(rows.map(({ startsAt }) => startsAt)).size < rows.length;

  function edit(edited: typeof rows) {
    setRows(edited);
    // What was said about the previous version no longer applies.
    save.reset();
  }
  function addAfter(index: number, { startsAt, themeId }: ThemeChange) {
    const times = rows.map((row) => row.startsAt);
    const added = { startsAt: timeAfter(startsAt, times), themeId, key: nextKey.current++ };
    edit(rows.toSpliced(index + 1, 0, added));
  }
  const update = (key: number, values: Partial<ThemeChange>) =>
    edit(rows.map((row) => (row.key === key ? { ...row, ...values } : row)));

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const sorted = rows.toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
        setRows(sorted);
        const changes = sorted.map(({ startsAt, themeId }) => ({ startsAt, themeId }));
        save.mutate({ ...choice, changes });
      }}
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(({ key, startsAt, themeId }, index) => (
          <li key={key} className="flex flex-col gap-3 rounded-2xl border-2 border-line p-3">
            <ThemePreview {...resolveTheme(themeId, themes)} />
            <Field id={`change-${key}-time`} label={t("theme.startsAt")}>
              <input
                id={`change-${key}-time`}
                type="time"
                required
                value={startsAt}
                onChange={(event) => update(key, { startsAt: event.target.value })}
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
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={iconButtonStyle}
                aria-label={t("theme.removeChange", { time: startsAt })}
                disabled={rows.length <= minimumThemeChanges}
                onClick={() => edit(rows.filter((row) => row.key !== key))}
              >
                <Icon>
                  <path d="M5 12h14" />
                </Icon>
              </button>
              <button
                type="button"
                className={iconButtonStyle}
                aria-label={t("theme.addChange", { time: startsAt })}
                disabled={rows.length >= maximumThemeChanges}
                onClick={() => addAfter(index, { startsAt, themeId })}
              >
                <Icon>
                  <path d="M12 5v14M5 12h14" />
                </Icon>
              </button>
            </div>
          </li>
        ))}
      </ul>
      <small className="text-muted text-sm">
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
