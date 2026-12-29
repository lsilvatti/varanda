import { builtInThemeIds, type Theme, type ThemeId } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { Button, CheckboxField, Columns, HelpText, Icon } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { resolveTheme } from "../theme/current-theme.ts";
import type { Draft } from "./draft.ts";
import { useThemeOptions } from "./theme-options.ts";
import { ThemePreview } from "./theme-preview.tsx";
import { ThemeSchedule } from "./theme-schedule.tsx";

type Props = {
  draft: Draft;
  themes: Theme[];
  deleteError?: Error | null;
  isDeleting?: boolean;
  onChange: (values: Partial<Draft>) => void;
  onCreateTheme: () => void;
  onEditTheme: (id: ThemeId) => void;
  onDeleteTheme: (theme: Theme) => void;
};

export function ThemeFields({
  draft,
  themes,
  deleteError = null,
  isDeleting = false,
  onChange,
  onCreateTheme,
  onEditTheme,
  onDeleteTheme,
}: Props) {
  const { t } = useTranslation();
  const options = useThemeOptions(themes);

  const customThemes = (
    <div className="flex flex-col gap-4 border-line border-t pt-5">
      <HelpText>{t("theme.ownHelp")}</HelpText>
      <ErrorMessage error={deleteError} />
      <Columns count={4}>
        {themes.map((theme) => {
          const actions = (
            <div className="relative z-20 flex flex-none items-center">
              <Button
                shape="square"
                variant="quiet"
                aria-label={t("theme.edit", { name: theme.name })}
                onClick={() => onEditTheme(theme.id)}
              >
                <Icon name="edit" />
              </Button>
              <Button
                shape="square"
                variant="quiet"
                aria-label={t("actions.delete", { name: theme.name })}
                disabled={isDeleting}
                onClick={() => onDeleteTheme(theme)}
              >
                <Icon name="trash" />
              </Button>
            </div>
          );

          return (
            <div
              key={theme.id}
              className={`relative flex flex-col gap-2 rounded-[var(--varanda-panel-radius)] border-2 border-line p-2 ${draft.changesWithTime ? "" : "has-checked:border-primary"}`}
            >
              <ThemePreview {...resolveTheme(theme.id, themes)} />
              <div className="flex min-h-[var(--varanda-control-height)] items-center gap-1 pl-1">
                {draft.changesWithTime ? (
                  <span className="min-w-0 flex-1 break-words font-medium">{theme.name}</span>
                ) : (
                  /* Stretches over the card while the radio and actions sit above it. */
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 font-medium after:absolute after:inset-0 after:z-10 after:content-['']">
                    <input
                      type="radio"
                      name="themeId"
                      className="relative z-20"
                      checked={draft.themeId === theme.id}
                      onChange={() => onChange({ themeId: theme.id })}
                    />
                    <span className="min-w-0 break-words">{theme.name}</span>
                  </label>
                )}
                {actions}
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={onCreateTheme}
          className="flex h-full min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--varanda-panel-radius)] border-2 border-control border-dashed bg-transparent p-4 font-medium text-ink transition-colors hover:border-primary hover:bg-[color-mix(in_srgb,var(--varanda-accent)_18%,transparent)]"
        >
          <Icon name="add" className="size-6" />
          <span>{t("theme.create")}</span>
        </button>
      </Columns>
    </div>
  );

  return (
    <>
      <CheckboxField
        label={t("theme.changesWithTime")}
        checked={draft.changesWithTime}
        onChange={(event) => onChange({ changesWithTime: event.target.checked })}
      />
      {draft.changesWithTime ? (
        <>
          <ThemeSchedule
            rows={draft.changes}
            options={options}
            themes={themes}
            onChange={(changes) => onChange({ changes })}
          />
          {customThemes}
        </>
      ) : (
        <fieldset className="relative flex flex-col gap-5">
          <legend className="sr-only">{t("theme.choose")}</legend>
          <Columns count={4}>
            {builtInThemeIds.map((id) => (
              <label
                key={id}
                className="flex cursor-pointer flex-col gap-2 rounded-[var(--varanda-panel-radius)] border-2 border-line p-2 has-checked:border-primary"
              >
                <ThemePreview {...resolveTheme(id, themes)} />
                <span className="flex min-h-[var(--varanda-control-height)] items-center gap-2 px-1 font-medium">
                  <input
                    type="radio"
                    name="themeId"
                    checked={draft.themeId === id}
                    onChange={() => onChange({ themeId: id })}
                  />
                  <span className="min-w-0 break-words">{t(`theme.names.${id}`)}</span>
                </span>
              </label>
            ))}
          </Columns>
          {customThemes}
        </fieldset>
      )}
    </>
  );
}
