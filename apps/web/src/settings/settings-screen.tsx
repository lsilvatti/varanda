import { useMutation } from "@tanstack/react-query";
import {
  type Appearance,
  type Language,
  languageSchema,
  maximumCodeLength,
  type Settings,
  searchEngineSchema,
} from "@varanda/contract";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { chooseTheme, saveCustomCss, saveIdentity, uploadImage } from "../api.ts";
import { CobogoBlock } from "../brand.tsx";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import { LeaveGuard } from "../leave-guard.tsx";
import { QueryStatus } from "../query-status.tsx";
import { Screen } from "../screen.tsx";
import { useAppearance, useAppearanceChange } from "../theme/use-appearance.ts";
import { type Draft, draftOf, withoutTheme } from "./draft.ts";
import { ImageField, type PickedImage } from "./image-field.tsx";
import { OwnThemes } from "./own-themes.tsx";
import { Section } from "./section.tsx";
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
  const settings = useSettings();
  const appearance = useAppearance();

  if (settings.data && appearance.data) {
    return <SettingsForm settings={settings.data} appearance={appearance.data} />;
  }
  return (
    <SettingsLayout>
      <QueryStatus query={settings.data ? appearance : settings} />
    </SettingsLayout>
  );
}

function SettingsLayout({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen
      name="settings"
      isTopFixed
      top={
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
          <Link to="/" className="flex min-h-11 items-center rounded-xl bg-panel px-4 font-medium">
            {t("settings.back")}
          </Link>
          {actions}
        </div>
      }
    >
      <h2 className="self-start rounded-xl bg-panel px-4 py-2 font-semibold text-2xl">
        {t("settings.title")}
      </h2>
      {children}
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
        customJavaScript: draft.customJavaScript,
        checkIntervalInSeconds: Number(draft.checkInterval),
      });
      const { identity } = await identityChange.mutateAsync({
        language: draft.language,
        name: draft.name,
        logoId: await storedId(draft.logo),
        faviconId: await storedId(draft.favicon),
      });
      await cssChange.mutateAsync(draft.customCss);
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

  function update(values: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...values }));
    setIsChanged(true);
    save.reset();
  }

  return (
    <SettingsLayout
      actions={
        <div className="flex min-w-0 items-center gap-3 rounded-xl bg-panel">
          {save.isError && (
            <div className="py-2 pl-4 text-sm">
              <ErrorMessage error={save.error} />
            </div>
          )}
          {isChanged && !save.isError && <p className="pl-4 text-muted">{t("settings.unsaved")}</p>}
          {save.isSuccess && (
            <p role="status" className="pl-4">
              {t("settings.saved")}
            </p>
          )}
          <button
            type="submit"
            form={formId}
            disabled={save.isPending || (draft.changesWithTime && hasRepeatedTime(draft.changes))}
          >
            {t("actions.save")}
          </button>
        </div>
      }
    >
      <LeaveGuard isChanged={isChanged} />
      <form
        id={formId}
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Section title={t("identity.title")}>
          <div className="grid gap-5 lg:grid-cols-3">
            <Field id="installation-name" label={t("identity.name")}>
              <input
                id="installation-name"
                value={draft.name}
                onChange={(event) => update({ name: event.target.value })}
                maxLength={40}
                required
              />
            </Field>
            <ImageField
              id="logo"
              label={t("identity.logo")}
              help={t("identity.logoHelp")}
              image={draft.logo}
              fallback={<CobogoBlock className="size-12 flex-none" />}
              onChange={(logo) => update({ logo })}
            />
            <ImageField
              id="favicon"
              label={t("identity.favicon")}
              help={t("identity.faviconHelp")}
              image={draft.favicon}
              fallback={null}
              onChange={(favicon) => update({ favicon })}
            />
          </div>
        </Section>
        <Section title={t("settings.general")}>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field id="language" label={t("settings.language")}>
              <select
                id="language"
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
              </select>
            </Field>
            <Field
              id="search-engine"
              label={t("settings.searchEngine")}
              help={t("settings.searchEngineHelp")}
            >
              <select
                id="search-engine"
                aria-describedby="search-engine-help"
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
              </select>
            </Field>
            <Field id="check-interval" label={t("settings.checkInterval")}>
              <input
                id="check-interval"
                type="number"
                min={10}
                max={3600}
                value={draft.checkInterval}
                onChange={(event) => update({ checkInterval: event.target.value })}
                required
              />
            </Field>
          </div>
          <label className="flex min-h-11 items-center gap-2.5">
            <input
              type="checkbox"
              checked={draft.opensInNewTab}
              onChange={(event) => update({ opensInNewTab: event.target.checked })}
            />
            {t("settings.opensInNewTab")}
          </label>
        </Section>
        <Section title={t("theme.title")}>
          <ThemeFields draft={draft} themes={appearance.themes} onChange={update} />
        </Section>
        <Section title={t("customCode.title")}>
          <div className="grid gap-5 lg:grid-cols-2">
            <Field id="custom-css" label={t("customCode.css")} help={t("customCode.cssHelp")}>
              <textarea
                id="custom-css"
                aria-describedby="custom-css-help"
                rows={12}
                spellCheck={false}
                maxLength={maximumCodeLength}
                value={draft.customCss}
                onChange={(event) => update({ customCss: event.target.value })}
              />
            </Field>
            <Field
              id="custom-javascript"
              label={t("customCode.javaScript")}
              help={t("customCode.javaScriptHelp")}
            >
              <textarea
                id="custom-javascript"
                aria-describedby="custom-javascript-help"
                rows={12}
                spellCheck={false}
                maxLength={maximumCodeLength}
                value={draft.customJavaScript}
                onChange={(event) => update({ customJavaScript: event.target.value })}
              />
            </Field>
          </div>
        </Section>
      </form>
      {/* Outside the form, because it has forms of its own. */}
      <OwnThemes
        themes={appearance.themes}
        onDeleted={(id) => setDraft((current) => withoutTheme(current, id))}
      />
    </SettingsLayout>
  );
}
