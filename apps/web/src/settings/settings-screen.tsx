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
  InputField,
  Panel,
  SelectField,
} from "../components/index.ts";
import { CobogoBlock, LeaveGuard, QueryStatus, Screen, TitleBar } from "../shell/index.ts";
import { useAppearance, useAppearanceChange } from "../theme/use-appearance.ts";
import { CodeList, withoutKey } from "./code-list.tsx";
import { type Draft, draftOf, withoutTheme } from "./draft.ts";
import { ExportPanel } from "./export-panel.tsx";
import { ImageField, type PickedImage } from "./image-field.tsx";
import { isOnlySpaces } from "./names.ts";
import { NetworkFields } from "./network-fields.tsx";
import { networksIn, networksProblem } from "./networks.ts";
import { OwnThemes } from "./own-themes.tsx";
import { hasRepeatedTime, sortedByTime } from "./theme-changes.ts";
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
  const [isChanged, setIsChanged] = useState(false);
  const settingsChange = useSettingsChange();
  const identityChange = useAppearanceChange(saveIdentity);
  const cssChange = useAppearanceChange(saveCustomCss);
  const choiceChange = useAppearanceChange(chooseTheme);

  const save = useMutation({
    mutationFn: async () => {
      await settingsChange.mutateAsync({
        searchEngine: draft.searchEngine,
        opensInNewTab: draft.opensInNewTab,
        temperatureUnit: draft.temperatureUnit,
        openNetworks: networksIn(draft.openNetworks),
        trustedProxies: networksIn(draft.trustedProxies),
        customJavaScript: draft.customJavaScript.map(withoutKey),
        checkIntervalInSeconds: Number(draft.checkInterval),
      });
      const { identity } = await identityChange.mutateAsync({
        language: draft.language,
        name: draft.name,
        logoId: await storedId(draft.logo),
        faviconId: await storedId(draft.favicon),
      });
      await cssChange.mutateAsync(draft.customCss.map(withoutKey));
      const changes = sortedByTime(draft.changes);
      const { themeId, changesWithTime } = draft;
      await choiceChange.mutateAsync({
        themeId,
        changesWithTime,
        changes: changes.map(({ startsAt, themeId }) => ({ startsAt, themeId })),
      });
      return { changes, logo: { id: identity.logoId }, favicon: { id: identity.faviconId } };
    },
    onSuccess: (saved) => {
      setDraft((current) => ({ ...current, ...saved }));
      setIsChanged(false);
    },
  });

  const hasNetworkProblem = [draft.openNetworks, draft.trustedProxies].some(networksProblem);
  const hasBlankName = isOnlySpaces(draft.name);
  const canSave =
    !hasNetworkProblem &&
    !hasBlankName &&
    !(draft.changesWithTime && hasRepeatedTime(draft.changes));

  function update(values: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...values }));
    setIsChanged(true);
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
              <p className="whitespace-nowrap px-1 text-muted text-sm">{t("settings.unsaved")}</p>
            )}
            {save.isSuccess && (
              <p role="status" className="whitespace-nowrap px-1 text-sm">
                {t("settings.saved")}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              form={formId}
              disabled={save.isPending || !canSave}
            >
              {t("actions.save")}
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
