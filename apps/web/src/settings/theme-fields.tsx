import { builtInThemeIds, type Theme, type ThemeId } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { Button, CheckboxField, Columns, FileButton, HelpText, Icon } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { resolveTheme } from "../theme/current-theme.ts";
import type { Draft } from "./draft.ts";
import { jsonFileTypes } from "./json-file.ts";
import { useThemeOptions } from "./theme-options.ts";
import { ThemePreview } from "./theme-preview.tsx";
import { ThemeSchedule } from "./theme-schedule.tsx";

type Props = {
  draft: Draft;
  themes: Theme[];
  /** Of the last action on a Theme. */
  error?: Error | null;
  /** Name of the Theme just imported. */
  importedName?: string | undefined;
  isDeleting?: boolean;
  isExporting?: boolean;
  isImporting?: boolean;
  onChange: (values: Partial<Draft>) => void;
  onCreateTheme: () => void;
  onEditTheme: (id: ThemeId) => void;
  onDeleteTheme: (theme: Theme) => void;
  onDuplicateTheme: (id: ThemeId) => void;
  onExportTheme: (theme: Theme) => void;
  onImportTheme: (file: File) => void;
};

export function ThemeFields({
  draft,
  themes,
  error = null,
  importedName,
  isDeleting = false,
  isExporting = false,
  isImporting = false,
  onChange,
  onCreateTheme,
  onEditTheme,
  onDeleteTheme,
  onDuplicateTheme,
  onExportTheme,
  onImportTheme,
}: Props) {
  const { t } = useTranslation();
  const options = useThemeOptions(themes);

  const card = (id: ThemeId, name: string, ownTheme?: Theme) => (
    <div
      key={id}
      className="relative flex flex-col gap-2 rounded-[var(--varanda-panel-radius)] border-2 border-line p-2 has-checked:border-primary"
    >
      <ThemePreview {...resolveTheme(id, themes)} />
      <div className="flex min-h-[var(--varanda-control-height)] flex-wrap items-center gap-1 pl-1">
        {draft.changesWithTime ? (
          <span className="min-w-0 flex-[1_1_7rem] break-words font-medium">{name}</span>
        ) : (
          /* Stretches over the card while the radio and actions sit above it. */
          <label className="flex min-w-0 flex-[1_1_7rem] cursor-pointer items-center gap-2 py-1 font-medium after:absolute after:inset-0 after:z-10 after:content-['']">
            <input
              type="radio"
              name="themeId"
              className="relative z-20"
              checked={draft.themeId === id}
              onChange={() => onChange({ themeId: id })}
            />
            <span className="min-w-0 break-words">{name}</span>
          </label>
        )}
        <div className="relative z-20 ml-auto flex flex-none items-center">
          {ownTheme && (
            <Button
              shape="square"
              variant="quiet"
              aria-label={t("theme.edit", { name })}
              onClick={() => onEditTheme(id)}
            >
              <Icon name="edit" />
            </Button>
          )}
          <Button
            shape="square"
            variant="quiet"
            aria-label={t("theme.duplicate", { name })}
            onClick={() => onDuplicateTheme(id)}
          >
            <Icon name="duplicate" />
          </Button>
          {ownTheme && (
            <Button
              shape="square"
              variant="quiet"
              aria-label={t("theme.export", { name })}
              disabled={isExporting}
              onClick={() => onExportTheme(ownTheme)}
            >
              <Icon name="download" />
            </Button>
          )}
          {ownTheme && (
            <Button
              shape="square"
              variant="quiet"
              aria-label={t("actions.delete", { name })}
              disabled={isDeleting}
              onClick={() => onDeleteTheme(ownTheme)}
            >
              <Icon name="trash" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  const builtInCards = builtInThemeIds.map((id) => card(id, t(`theme.names.${id}`)));

  const customThemes = (
    <div className="flex flex-col gap-4 border-line border-t pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <HelpText>{t("theme.ownHelp")}</HelpText>
        <FileButton accept={jsonFileTypes} disabled={isImporting} onFile={onImportTheme}>
          {t("theme.import")}
        </FileButton>
      </div>
      <ErrorMessage error={error} />
      {importedName !== undefined && (
        <HelpText role="status">{t("theme.imported", { name: importedName })}</HelpText>
      )}
      <Columns count={4}>
        {/* Without a choice to make, the built-in Themes are here only to be duplicated. */}
        {draft.changesWithTime && builtInCards}
        {themes.map((theme) => card(theme.id, theme.name, theme))}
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
          <Columns count={4}>{builtInCards}</Columns>
          {customThemes}
        </fieldset>
      )}
    </>
  );
}
