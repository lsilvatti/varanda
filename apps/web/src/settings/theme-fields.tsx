import type { Theme } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { CheckboxField, Columns } from "../components/index.ts";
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
      <CheckboxField
        label={t("theme.changesWithTime")}
        checked={draft.changesWithTime}
        onChange={(event) => onChange({ changesWithTime: event.target.checked })}
      />
      {draft.changesWithTime ? (
        <ThemeSchedule
          rows={draft.changes}
          options={options}
          themes={themes}
          onChange={(changes) => onChange({ changes })}
        />
      ) : (
        <fieldset className="relative">
          <legend className="sr-only">{t("theme.choose")}</legend>
          <Columns count={4}>
            {options.map(({ id, name }) => (
              <label
                key={id}
                className="flex cursor-pointer flex-col gap-2 rounded-[var(--varanda-panel-radius)] border-2 border-line p-2 has-checked:border-primary"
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
          </Columns>
        </fieldset>
      )}
    </>
  );
}
