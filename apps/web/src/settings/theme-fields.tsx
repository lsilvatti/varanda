import type { Theme } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { resolveTheme } from "../theme/current-theme.ts";
import type { Draft } from "./draft.ts";
import { useThemeOptions } from "./theme-options.ts";
import { ThemePreview } from "./theme-preview.tsx";
import { ThemeSchedule } from "./theme-schedule.tsx";

type Props = {
  draft: Draft;
  themes: Theme[];
  onChange: (values: Partial<Draft>) => void;
};

export function ThemeFields({ draft, themes, onChange }: Props) {
  const { t } = useTranslation();
  const options = useThemeOptions(themes);

  return (
    <>
      <label className="flex min-h-11 items-center gap-2.5 self-start">
        <input
          type="checkbox"
          checked={draft.changesWithTime}
          onChange={(event) => onChange({ changesWithTime: event.target.checked })}
        />
        {t("theme.changesWithTime")}
      </label>
      {draft.changesWithTime ? (
        <ThemeSchedule
          rows={draft.changes}
          options={options}
          themes={themes}
          onChange={(changes) => onChange({ changes })}
        />
      ) : (
        <fieldset>
          <legend className="sr-only">{t("theme.title")}</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {options.map(({ id, name }) => (
              <label
                key={id}
                className="flex cursor-pointer flex-col gap-2 rounded-2xl border-2 border-line p-2 has-checked:border-primary"
              >
                <ThemePreview {...resolveTheme(id, themes)} />
                <span className="flex items-center gap-2 px-1 pb-1 font-medium">
                  <input
                    type="radio"
                    name="themeId"
                    checked={draft.themeId === id}
                    onChange={() => onChange({ themeId: id })}
                  />
                  <span className="min-w-0 break-words">{name}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}
