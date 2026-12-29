import { useMutation } from "@tanstack/react-query";
import {
  type Appearance,
  type Language,
  languageSchema,
  type Settings,
  searchEngineSchema,
  temperatureUnits,
} from "@varanda/contract";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { chooseTheme, saveCustomCss, saveIdentity, uploadImage } from "../api.ts";
import {
  Button,
  CheckboxField,
  ChoiceField,
  Columns,
  Icon,
  InputField,
  Panel,
  SelectField,
} from "../components/index.ts";
import { CobogoBlock, LeaveGuard, QueryStatus, Screen, TitleBar } from "../shell/index.ts";
import { useAppearance, useAppearanceChange } from "../theme/use-appearance.ts";
import { CodeList } from "./code-list.tsx";
import { type Draft, draftOf, savesTheSame, valuesOf, withoutTheme } from "./draft.ts";
import { ExportPanel } from "./export-panel.tsx";
import { ImageField, type PickedImage } from "./image-field.tsx";
import { isOnlySpaces } from "./names.ts";
import { NetworkFields } from "./network-fields.tsx";
import { OwnThemes } from "./own-themes.tsx";
import { sortedByTime } from "./theme-changes.ts";
import { ThemeFields } from "./theme-fields.tsx";
import { useSettings, useSettingsChange } from "./use-settings.ts";

/** Each in its own words, so that it can be found by those who read no other. */
const languageNames: Record<Language, string> = { en: "English", pt: "Português" };

/** Product names, so they are the same in every language. */
const engineNames: Record<Settings["searchEngine"], string> = {
  google: "Google",
  duckduckgo: "DuckDuckGo",
  bing: "Bing",
  brave: "Brave Search",
  startpage: "Startpage",
};

export function SettingsScreen() {
  const { t } = useTranslation();
  const settings = useSettings();
  const appearance = useAppearance();

  if (settings.data && appearance.data) {
    return <SettingsForm settings={settings.data} appearance={appearance.data} />;
  }
  return (
    <Screen name="settings" top={{ bar: <TitleBar canGoBack title={t("settings.title")} /> }}>
      <Panel>
        <QueryStatus query={settings.data ? appearance : settings} />
      </Panel>
    </Screen>
  );
}

const storedId = ({ id, file }: PickedImage) => (file ? uploadImage(file) : id);

type FormProps = { settings: Settings; appearance: Appearance };

/** One button saves everything, except the Themes the Administrator creates. */
function SettingsForm({ settings, appearance }: FormProps) {
  const { t } = useTranslation();
  const formId = useId();
  const [draft, setDraft] = useState(() => draftOf(appearance, settings));
  const settingsChange = useSettingsChange();
  const identityChange = useAppearanceChange(saveIdentity);
  const cssChange = useAppearanceChange(saveCustomCss);
  const choiceChange = useAppearanceChange(chooseTheme);

  const save = useMutation({
    mutationFn: async () => {
      const { settings, identity, customCss, choice } = valuesOf(draft);
      await settingsChange.mutateAsync(settings);
      const { language, name, logo, favicon } = identity;
      const saved = await identityChange.mutateAsync({
        language,
        name,
        logoId: await storedId(logo),
        faviconId: await storedId(favicon),
      });
      await cssChange.mutateAsync(customCss);
      await choiceChange.mutateAsync(choice);
      const { logoId, faviconId } = saved.identity;
      return {
        changes: sortedByTime(draft.changes),
        logo: { id: logoId },
        favicon: { id: faviconId },
      };
    },
    onSuccess: (saved) => setDraft((current) => ({ ...current, ...saved })),
  });

  // Saving takes several requests, and until the last one the changes still count as unsaved.
  const isChanged = save.isPending || !savesTheSame(draft, draftOf(appearance, settings));
  const hasBlankName = isOnlySpaces(draft.name);

  function update(values: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...values }));
    save.reset();
  }

  function discard() {
    setDraft(draftOf(appearance, settings));
    save.reset();
  }

  return (
    <Screen
      name="settings"
      hasUnsavedChanges={isChanged}
      error={save.error}
      top={{
        bar: (
          <TitleBar canGoBack title={t("settings.title")}>
            {isChanged && (
              <>
                <p className="whitespace-nowrap px-1 text-muted text-sm @max-lg:sr-only">
                  {t("settings.unsaved")}
                </p>
                <Button
                  variant="quiet"
                  className="@max-lg:w-11 @max-lg:p-0"
                  aria-label={t("actions.discard")}
                  disabled={save.isPending}
                  onClick={discard}
                >
                  <Icon name="undo" />
                  <span className="@max-lg:hidden">{t("actions.discard")}</span>
                </Button>
              </>
            )}
            {save.isSuccess && !isChanged && (
              <p role="status" className="whitespace-nowrap px-1 text-sm">
                {t("settings.saved")}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              form={formId}
              disabled={save.isPending || !isChanged}
              aria-busy={save.isPending || undefined}
            >
              {save.isPending ? t("actions.saving") : t("actions.save")}
            </Button>
          </TitleBar>
        ),
      }}
    >
      <LeaveGuard isChanged={isChanged} />
      <form
        id={formId}
        className="flex flex-col gap-[var(--varanda-gap)]"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Panel title={t("identity.title")}>
          <Columns count={3}>
            <InputField
              label={t("identity.name")}
              value={draft.name}
              onChange={(event) => update({ name: event.target.value })}
              maxLength={40}
              required
              error={hasBlankName ? t("fields.onlySpaces") : undefined}
            />
            <ImageField
              label={t("identity.logo")}
              help={t("identity.logoHelp")}
              image={draft.logo}
              fallback={<CobogoBlock className="size-12 flex-none" />}
              onChange={(logo) => update({ logo })}
            />
            <ImageField
              label={t("identity.favicon")}
              help={t("identity.faviconHelp")}
              image={draft.favicon}
              fallback={null}
              onChange={(favicon) => update({ favicon })}
            />
          </Columns>
        </Panel>
        <Panel title={t("settings.general")}>
          <Columns count={3}>
            <SelectField
              label={t("settings.language")}
              value={draft.language ?? ""}
              onChange={({ target }) =>
                update({ language: target.value ? languageSchema.parse(target.value) : null })
              }
            >
              <option value="">{t("settings.browserLanguage")}</option>
              {languageSchema.options.map((language) => (
                <option key={language} value={language} lang={language}>
                  {languageNames[language]}
                </option>
              ))}
            </SelectField>
            <SelectField
              label={t("settings.searchEngine")}
              help={t("settings.searchEngineHelp")}
              value={draft.searchEngine}
              onChange={(event) =>
                update({ searchEngine: searchEngineSchema.parse(event.target.value) })
              }
            >
              {searchEngineSchema.options.map((engine) => (
                <option key={engine} value={engine}>
                  {engineNames[engine]}
                </option>
              ))}
            </SelectField>
            <InputField
              label={t("settings.checkInterval")}
              type="number"
              min={10}
              max={3600}
              value={draft.checkInterval}
              onChange={(event) => update({ checkInterval: event.target.value })}
              required
            />
          </Columns>
          <ChoiceField
            className="max-w-xs"
            label={t("settings.temperatureUnit")}
            options={temperatureUnits.map((value) => ({
              value,
              label: t(`settings.temperatureUnits.${value}`),
            }))}
            value={draft.temperatureUnit}
            onChange={(temperatureUnit) => update({ temperatureUnit })}
          />
          <CheckboxField
            label={t("settings.opensInNewTab")}
            checked={draft.opensInNewTab}
            onChange={(event) => update({ opensInNewTab: event.target.checked })}
          />
        </Panel>
        <NetworkFields draft={draft} onChange={update} />
        <Panel title={t("theme.title")}>
          <ThemeFields draft={draft} themes={appearance.themes} onChange={update} />
        </Panel>
      </form>
      {/* Outside the form, because they have forms of their own. */}
      <OwnThemes
        themes={appearance.themes}
        onDeleted={(id) => setDraft((current) => withoutTheme(current, id))}
      />
      <Panel title={t("customCode.title")}>
        <CodeList
          language="css"
          codes={draft.customCss}
          onChange={(customCss) => update({ customCss })}
        />
        <CodeList
          language="javaScript"
          codes={draft.customJavaScript}
          onChange={(customJavaScript) => update({ customJavaScript })}
        />
      </Panel>
      <ExportPanel settings={settings} hasUnsavedChanges={isChanged} />
    </Screen>
  );
}
