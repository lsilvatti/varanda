import { useMutation } from "@tanstack/react-query";
import {
  type Appearance,
  codeLength,
  type Integration,
  type IntegrationFile,
  integrationIntervalChoices,
  type Language,
  languageSchema,
  maximumCodeLength,
  type Settings,
  searchEngineSchema,
  sizeUnits,
  statusStyles,
  type Theme,
  type ThemeId,
  temperatureUnits,
} from "@varanda/contract";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Navigate } from "react-router";
import {
  ApiError,
  addTheme,
  deleteIntegration,
  deleteTheme,
  duplicateIntegration,
  importIntegrationFile,
  updateTheme,
} from "../api.ts";
import {
  Button,
  CheckboxField,
  ChoiceField,
  ConfirmDialog,
  classes,
  HelpText,
  Icon,
  type IconName,
  InputField,
  Panel,
  SelectField,
  SideMenu,
} from "../components/index.ts";
import { type EditedIntegration, IntegrationForm } from "../integrations/integration-form.tsx";
import { useIntegrationChange, useIntegrations } from "../integrations/use-integrations.ts";
import { usePage } from "../page/use-page.ts";
import {
  addressOf,
  isSettingsAddress,
  type Section,
  sections,
  settingsAddress,
} from "../settings-address.ts";
import {
  ErrorMessage,
  LeaveGuard,
  QueryStatus,
  Screen,
  TitleBar,
  VarandaSymbol,
} from "../shell/index.ts";
import { resolveTheme } from "../theme/current-theme.ts";
import { useAppearance, useAppearanceChange } from "../theme/use-appearance.ts";
import { codeLimitId } from "./code-limit.ts";
import { CodeList } from "./code-list.tsx";
import {
  changedSections,
  type Draft,
  draftOf,
  savesTheSame,
  waitingSections,
  withoutTheme,
} from "./draft.ts";
import { EditingFields } from "./editing-fields.tsx";
import { ExportPanel } from "./export-panel.tsx";
import { ImageField, useImageUrl } from "./image-field.tsx";
import { IntegrationFields, servicesUsingIntegrations } from "./integration-fields.tsx";
import { downloadIntegration, readIntegrationFile } from "./integration-file.ts";
import { IntegrationImportDialog } from "./integration-import-dialog.tsx";
import { IntegrationViewDialog } from "./integration-view-dialog.tsx";
import { isOnlySpaces } from "./names.ts";
import { NetworkFields } from "./network-fields.tsx";
import { withTypedAdded } from "./networks.ts";
import { ThemeFields } from "./theme-fields.tsx";
import { downloadTheme, importTheme } from "./theme-file.ts";
import { ThemeForm } from "./theme-form.tsx";
import { copyName, useThemeOptions } from "./theme-options.ts";
import { useOpenSection } from "./use-open-section.ts";
import { useChoiceAtOnce, useSave } from "./use-save.ts";
import { useSettings } from "./use-settings.ts";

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

const statusCheckPresets = [30, 60, 120, 300] as const;

/** Those offered, and the saved one when an Import brought another. */
const intervalOptions = (chosen: number) =>
  [...new Set([...integrationIntervalChoices, chosen])].sort((one, other) => one - other);

const sectionMeta: Record<
  Section,
  { icon: IconName; group: "appearance" | "services" | "advanced" }
> = {
  general: { icon: "home", group: "appearance" },
  page: { icon: "header", group: "appearance" },
  theme: { icon: "palette", group: "appearance" },
  integrations: { icon: "puzzle", group: "services" },
  networks: { icon: "shield", group: "services" },
  customCode: { icon: "code", group: "advanced" },
  export: { icon: "download", group: "advanced" },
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

/** Refusals of what was typed or picked. They appear where it can be corrected, not at the top. */
const isAboutValues = (error: Error | null) =>
  error instanceof ApiError &&
  ["network-not-private", "image-not-accepted", "invalid-request"].includes(error.code);

/** The same function every time, so that React calls it only when the element appears. */
const focus = (element: HTMLElement | null) => element?.focus();

const idOf = (section: Section) => `settings-${section}`;
const titleIdOf = (section: Section) => `${idOf(section)}-title`;

type FormProps = { settings: Settings; appearance: Appearance };

/** One button saves everything, except the Themes and the choice of a new one made with it. */
function SettingsForm({ settings, appearance }: FormProps) {
  const { t } = useTranslation();
  const formId = useId();
  const saved = draftOf(appearance, settings);
  const [draft, setDraft] = useState(saved);
  // Held by the code dialog, outside the draft, until it is applied.
  const [hasTypedCode, setHasTypedCode] = useState(false);
  const [hasThemeChanges, setHasThemeChanges] = useState(false);
  const [hasIntegrationChanges, setHasIntegrationChanges] = useState(false);
  // A new Theme has a source to start from. One being edited has its own identifier.
  const [openThemeForm, setOpenThemeForm] = useState<
    { editedId: ThemeId } | { sourceId: ThemeId; name: string }
  >();
  const [deletingTheme, setDeletingTheme] = useState<Theme>();
  // Empty for a new one. As it was when opened, because it is what the changes are told against.
  const [openIntegrationForm, setOpenIntegrationForm] = useState<{ edited?: EditedIntegration }>();
  const [viewedIntegration, setViewedIntegration] = useState<Integration>();
  const [reviewingIntegration, setReviewingIntegration] = useState<IntegrationFile>();
  const [deletingIntegration, setDeletingIntegration] = useState<Integration>();
  const integrationsQuery = useIntegrations();
  const page = usePage().data;
  const servicesByIntegration = servicesUsingIntegrations(page);
  const removeTheme = useAppearanceChange(deleteTheme);
  const copyIntegration = useIntegrationChange(({ id, name }: { id: string; name: string }) =>
    duplicateIntegration(id, name),
  );
  const removeIntegration = useIntegrationChange(deleteIntegration);
  const exportIntegration = useMutation({ mutationFn: downloadIntegration });
  const readIntegration = useMutation({ mutationFn: readIntegrationFile });
  const importIntegration = useIntegrationChange(importIntegrationFile);
  const exportTheme = useMutation({ mutationFn: downloadTheme });
  const addFromFile = useAppearanceChange(importTheme);
  const editedTheme = appearance.themes.find(
    ({ id }) => openThemeForm && "editedId" in openThemeForm && id === openThemeForm.editedId,
  );
  const themeOptions = useThemeOptions(appearance.themes);
  const { save, failed } = useSave(draft, saved, setDraft);
  const chooseAtOnce = useChoiceAtOnce(appearance.choice, (themeId) => update({ themeId }));
  // While it changes with the time, on screen or as saved, there is no single Theme to choose.
  const changesWithTime = draft.changesWithTime || appearance.choice.changesWithTime;
  const logoUrl = useImageUrl(draft.logo);

  // Saving takes several requests, and until the last one the changes still count as unsaved.
  const isChanged = save.isPending || !savesTheSame(draft, saved);
  const hasBlankName = isOnlySpaces(draft.name);
  const codesOf = { css: draft.customCss, javaScript: draft.customJavaScript };

  const sectionTitles: Record<Section, string> = {
    general: t("settings.general"),
    page: t("settings.page"),
    networks: t("networks.title"),
    theme: t("theme.title"),
    integrations: t("integrations.title"),
    customCode: t("customCode.title"),
    export: t("export.title"),
  };
  const titlesOf = (sections: Section[]) => sections.map((section) => sectionTitles[section]);
  const unsaved = {
    failed: titlesOf(failed),
    waiting: titlesOf(waitingSections(failed, draft, saved)),
  };
  const refused = isAboutValues(save.error) ? failed[0] : undefined;
  const { isKnown, isWide, openSection, show, showList } = useOpenSection(refused);
  const menu = useRef<HTMLElement>(null);
  const lastSection = useRef(openSection);
  // Back on the list, the focus goes to the section left, because where it was is now hidden.
  useEffect(() => {
    const left = lastSection.current;
    lastSection.current = openSection;
    if (openSection || !left) return;
    menu.current?.querySelector<HTMLElement>(`[href="${addressOf(left)}"]`)?.focus();
  }, [openSection]);
  // Appears only once its section is open, because what is hidden cannot receive the focus.
  const failureIn = (section: Section) =>
    section === refused &&
    section === openSection && (
      <ErrorMessage ref={focus} tabIndex={-1} error={save.error} unsaved={unsaved} />
    );
  // All stay on the page, so that they keep what was typed and take part in the validation.
  const attributesOf = (section: Section) => ({
    id: idOf(section),
    titleId: titleIdOf(section),
    title: sectionTitles[section],
    hidden: section !== openSection,
  });

  const changed = changedSections(draft, saved);
  const isMarked = (section: Section) =>
    changed.includes(section) ||
    (section === "customCode" && hasTypedCode) ||
    (section === "theme" && hasThemeChanges) ||
    (section === "integrations" && hasIntegrationChanges);

  function update(values: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...values }));
    // While it saves, the result is still to come.
    if (!save.isPending) save.reset();
  }

  /** What the last action on a Theme led to no longer matters once another one starts. */
  function clearThemeResults() {
    removeTheme.reset();
    exportTheme.reset();
    addFromFile.reset();
  }

  /** What the last action on an Integration led to no longer matters once another one starts. */
  function clearIntegrationResults() {
    copyIntegration.reset();
    removeIntegration.reset();
    exportIntegration.reset();
    readIntegration.reset();
    importIntegration.reset();
    setReviewingIntegration(undefined);
  }

  function handleDuplicateIntegration(integration: Integration) {
    clearIntegrationResults();
    setViewedIntegration(undefined);
    copyIntegration.mutate({
      id: integration.id,
      name: t("integrations.copyName", { name: integration.definition.name }),
    });
  }

  function discard() {
    setDraft(saved);
    save.reset();
  }

  function choose(section: Section) {
    show(section);
    window.scrollTo(0, 0);
    document.getElementById(titleIdOf(section))?.focus({ preventScroll: true });
  }

  // The browser leads to the first invalid field right after this event, but only to one in sight.
  // Its section must therefore be open before the event ends.
  function openInvalid({ target, currentTarget }: FormEvent<HTMLFormElement>) {
    if (target !== currentTarget.querySelector(":invalid:not(fieldset)")) return;
    const isInside = (section: Section) =>
      document.getElementById(idOf(section))?.contains(target as Element);
    const invalid = sections.find(isInside);
    if (invalid && invalid !== openSection) show(invalid);
  }

  return (
    <Screen
      name="settings"
      hasUnsavedChanges={isChanged}
      error={refused ? null : save.error}
      unsaved={unsaved}
      top={{
        bar: (
          <TitleBar
            canGoBack
            parent={
              isWide || !openSection
                ? undefined
                : {
                    to: settingsAddress,
                    label: t("settings.backToSections"),
                    onOpen: showList,
                  }
            }
            title={isWide || !openSection ? t("settings.title") : sectionTitles[openSection]}
            isNoteEmpty={!isChanged && !save.isSuccess}
            note={
              <>
                <p
                  aria-live="polite"
                  className={classes("flex min-w-0 items-center gap-1.5", !isChanged && "sr-only")}
                >
                  {isChanged && (
                    <>
                      <span
                        aria-hidden="true"
                        className="size-2 flex-none rounded-full bg-[var(--surface-ink,var(--varanda-primary))]"
                      />
                      <span>{t("settings.unsaved")}</span>
                    </>
                  )}
                </p>
                {isChanged && (
                  <Button variant="quiet" disabled={save.isPending} onClick={discard}>
                    <Icon name="undo" />
                    <span>{t("actions.discard")}</span>
                  </Button>
                )}
                {save.isSuccess && !isChanged && (
                  <p role="status" className="px-1 text-[var(--surface-ink,var(--varanda-ink))]">
                    {t("settings.saved")}
                  </p>
                )}
              </>
            }
          >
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
      <LeaveGuard
        isChanged={isChanged || hasTypedCode || hasThemeChanges || hasIntegrationChanges}
        staysAt={isSettingsAddress}
      />
      {!isKnown && <Navigate to="/settings" replace />}
      <div className="varanda-sections">
        <SideMenu
          ref={menu}
          hidden={!isWide && openSection !== undefined}
          label={t("settings.sections")}
          links={sections.map((section) => ({
            id: section,
            label: sectionTitles[section],
            to: addressOf(section),
            icon: sectionMeta[section].icon,
            group: t(`settings.menuGroups.${sectionMeta[section].group}`),
            mark: isMarked(section) ? t("settings.notSaved") : undefined,
          }))}
          openId={openSection}
          onOpen={choose}
        />
        {/* What a section lays side by side follows this width, of which the menu takes a part. */}
        <div className="@container min-w-0">
          <form
            id={formId}
            onInvalidCapture={openInvalid}
            onSubmit={(event) => {
              event.preventDefault();
              // The code is outside this form, so its limit cannot make the form invalid.
              const tooLong = (["css", "javaScript"] as const).find(
                (language) => codeLength(codesOf[language]) > maximumCodeLength,
              );
              if (tooLong) {
                show("customCode");
                document.getElementById(codeLimitId(tooLong))?.focus();
              } else {
                // The form is valid, so nothing stays in the fields of the networks.
                update({
                  openNetworks: withTypedAdded(draft.openNetworks),
                  trustedProxies: withTypedAdded(draft.trustedProxies),
                });
                save.mutate();
              }
            }}
          >
            <Panel {...attributesOf("general")} description={t("settings.generalDescription")}>
              {failureIn("general")}
              <div className="varanda-settings-group">
                <p className="varanda-settings-heading">{t("settings.identityGroup")}</p>
                <div className="varanda-settings-pair">
                  <InputField
                    label={t("identity.name")}
                    value={draft.name}
                    onChange={(event) => update({ name: event.target.value })}
                    maxLength={40}
                    required
                    error={hasBlankName ? t("fields.onlySpaces") : undefined}
                  />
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
                </div>
              </div>
              <div className="varanda-settings-group">
                <p className="varanda-settings-heading">{t("settings.brandingGroup")}</p>
                <div className="varanda-settings-pair">
                  <div className="varanda-settings-card">
                    <ImageField
                      label={t("identity.logo")}
                      help={t("identity.logoHelp")}
                      optional
                      image={draft.logo}
                      fallback={<VarandaSymbol className="size-12 flex-none" />}
                      onChange={(logo) => update({ logo })}
                    />
                  </div>
                  <div className="varanda-settings-card">
                    <ImageField
                      label={t("identity.favicon")}
                      help={t("identity.faviconHelp")}
                      optional
                      image={draft.favicon}
                      fallback={
                        logoUrl ? (
                          <img src={logoUrl} alt="" className="size-12 flex-none object-contain" />
                        ) : (
                          <VarandaSymbol className="size-12 flex-none" />
                        )
                      }
                      onChange={(favicon) => update({ favicon })}
                    />
                  </div>
                </div>
              </div>
            </Panel>
            <Panel {...attributesOf("page")} description={t("settings.pageDescription")}>
              {failureIn("page")}
              <div className="varanda-settings-group">
                <p className="varanda-settings-heading">{t("settings.navigationGroup")}</p>
                <SelectField
                  className="max-w-sm"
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
                <CheckboxField
                  label={t("settings.opensInNewTab")}
                  checked={draft.opensInNewTab}
                  onChange={(event) => update({ opensInNewTab: event.target.checked })}
                />
              </div>
              <div className="varanda-settings-group">
                <p className="varanda-settings-heading">{t("settings.servicesGroup")}</p>
                <ChoiceField
                  className="max-w-sm"
                  label={t("settings.statusShownAs")}
                  help={t(`settings.statusStyleHelp.${draft.statusShownAs}`)}
                  options={statusStyles.map((value) => ({
                    value,
                    label: t(`settings.statusStyles.${value}`),
                  }))}
                  value={draft.statusShownAs}
                  onChange={(statusShownAs) => update({ statusShownAs })}
                />
              </div>
              <div className="varanda-settings-group">
                <p className="varanda-settings-heading">{t("settings.unitsGroup")}</p>
                <div className="varanda-settings-pair">
                  <ChoiceField
                    className="max-w-xs"
                    label={t("settings.temperatureUnit")}
                    help={t("settings.temperatureUnitHelp")}
                    options={temperatureUnits.map((value) => ({
                      value,
                      label: t(`settings.temperatureUnits.${value}`),
                    }))}
                    value={draft.temperatureUnit}
                    onChange={(temperatureUnit) => update({ temperatureUnit })}
                  />
                  <ChoiceField
                    className="max-w-sm"
                    label={t("settings.sizeUnit")}
                    help={t(`settings.sizeUnitHelp.${draft.sizeUnit}`)}
                    options={sizeUnits.map((value) => ({
                      value,
                      label: t(`settings.sizeUnits.${value}`),
                    }))}
                    value={draft.sizeUnit}
                    onChange={(sizeUnit) => update({ sizeUnit })}
                  />
                </div>
              </div>
              <div className="varanda-settings-group">
                <p className="varanda-settings-heading">{t("settings.monitoringGroup")}</p>
                <HelpText>{t("settings.monitoringGroupHelp")}</HelpText>
                <div className="varanda-settings-card">
                  <div className="varanda-settings-card-head">
                    <h4 className="varanda-settings-card-title">
                      {t("settings.statusChecksTitle")}
                    </h4>
                    <span className="varanda-settings-scope">
                      {t("settings.statusChecksScope")}
                    </span>
                  </div>
                  <HelpText>{t("settings.statusChecksHelp")}</HelpText>
                  <div className="varanda-settings-presets">
                    {statusCheckPresets.map((seconds) => {
                      const label =
                        seconds < 60 || seconds % 60 !== 0
                          ? t("settings.seconds", { seconds })
                          : t("settings.minutes", { minutes: seconds / 60 });
                      return (
                        <Button
                          key={seconds}
                          aria-pressed={draft.checkInterval === String(seconds)}
                          onClick={() => update({ checkInterval: String(seconds) })}
                        >
                          {label}
                        </Button>
                      );
                    })}
                  </div>
                  <InputField
                    label={t("settings.checkInterval")}
                    help={t("settings.checkIntervalHelp")}
                    type="number"
                    min={10}
                    max={3600}
                    className="max-w-36"
                    value={draft.checkInterval}
                    onChange={(event) => update({ checkInterval: event.target.value })}
                    required
                  />
                </div>
                <div className="varanda-settings-card">
                  <div className="varanda-settings-card-head">
                    <h4 className="varanda-settings-card-title">
                      {t("settings.integrationIntervalTitle")}
                    </h4>
                    <span className="varanda-settings-scope">
                      {t("settings.integrationIntervalScope")}
                    </span>
                  </div>
                  <ChoiceField
                    className="max-w-sm"
                    label={t("settings.integrationInterval")}
                    help={t("settings.integrationIntervalHelp")}
                    options={intervalOptions(draft.integrationInterval).map((seconds) => ({
                      value: String(seconds),
                      label:
                        seconds < 60 || seconds % 60 !== 0
                          ? t("settings.seconds", { seconds })
                          : t("settings.minutes", { minutes: seconds / 60 }),
                    }))}
                    value={String(draft.integrationInterval)}
                    onChange={(seconds) => update({ integrationInterval: Number(seconds) })}
                  />
                </div>
              </div>
            </Panel>
            <NetworkFields
              {...attributesOf("networks")}
              description={t("networks.help")}
              failure={failureIn("networks")}
              draft={draft}
              saved={saved}
              onChange={update}
            >
              <EditingFields
                hidesButton={draft.hidesEditingButton}
                onHidesButtonChange={(hidesEditingButton) => update({ hidesEditingButton })}
                hasUnsavedChanges={isChanged}
              />
            </NetworkFields>
            <Panel {...attributesOf("theme")} description={t("theme.description")} data-wide="true">
              {failureIn("theme")}
              <ThemeFields
                draft={draft}
                themes={appearance.themes}
                error={removeTheme.error ?? exportTheme.error ?? addFromFile.error}
                importedName={addFromFile.data?.themes.at(-1)?.name}
                isDeleting={removeTheme.isPending}
                isExporting={exportTheme.isPending}
                isImporting={addFromFile.isPending}
                onChange={update}
                onCreateTheme={() => {
                  clearThemeResults();
                  setOpenThemeForm({ sourceId: "morning", name: "" });
                }}
                onEditTheme={(id) => {
                  clearThemeResults();
                  setOpenThemeForm({ editedId: id });
                }}
                onDuplicateTheme={(sourceId) => {
                  clearThemeResults();
                  const names = themeOptions.map(({ name }) => name);
                  const source = themeOptions.find(({ id }) => id === sourceId)?.name ?? "";
                  const copy = (name: string) => t("theme.copyName", { name });
                  setOpenThemeForm({ sourceId, name: copyName(source, names, copy) });
                }}
                onExportTheme={(theme) => {
                  clearThemeResults();
                  exportTheme.mutate(theme);
                }}
                onImportTheme={(file) => {
                  clearThemeResults();
                  addFromFile.mutate(file);
                }}
                onDeleteTheme={(theme) => {
                  clearThemeResults();
                  setDeletingTheme(theme);
                }}
              />
            </Panel>
            <Panel
              {...attributesOf("integrations")}
              description={
                <Trans
                  i18nKey="integrations.description"
                  components={{
                    page: (
                      <button
                        type="button"
                        className="cursor-pointer font-medium underline"
                        onClick={() => choose("page")}
                      />
                    ),
                  }}
                />
              }
              aside={
                <span className="varanda-settings-badge">{t("settings.savedImmediately")}</span>
              }
            >
              {failureIn("integrations")}
              <IntegrationFields
                integrations={integrationsQuery.data?.integrations}
                query={integrationsQuery}
                servicesByIntegration={servicesByIntegration}
                error={
                  copyIntegration.error ??
                  removeIntegration.error ??
                  exportIntegration.error ??
                  readIntegration.error
                }
                duplicatedName={copyIntegration.data?.definition.name}
                importedName={importIntegration.data?.definition.name}
                isDuplicating={copyIntegration.isPending}
                isDeleting={removeIntegration.isPending}
                isExporting={exportIntegration.isPending}
                isReadingFile={readIntegration.isPending}
                onCreateIntegration={() => {
                  clearIntegrationResults();
                  setOpenIntegrationForm({});
                }}
                onViewIntegration={(integration) => {
                  clearIntegrationResults();
                  setViewedIntegration(integration);
                }}
                onEditIntegration={({ id, definition }) => {
                  // The ready-made ones have no way to be edited.
                  if (definition.origin === "builtin") return;
                  clearIntegrationResults();
                  setOpenIntegrationForm({ edited: { id, definition } });
                }}
                onDuplicateIntegration={handleDuplicateIntegration}
                onExportIntegration={(integration) => {
                  clearIntegrationResults();
                  exportIntegration.mutate(integration);
                }}
                onImportIntegrationFile={(file) => {
                  clearIntegrationResults();
                  readIntegration.mutate(file, { onSuccess: setReviewingIntegration });
                }}
                onDeleteIntegration={(integration) => {
                  clearIntegrationResults();
                  setDeletingIntegration(integration);
                }}
              />
            </Panel>
          </form>
          <Panel {...attributesOf("customCode")} description={t("customCode.description")}>
            {failureIn("customCode")}
            <div className="varanda-settings-group">
              <CodeList
                language="css"
                codes={draft.customCss}
                onChange={(customCss) => update({ customCss })}
                onTypedChange={setHasTypedCode}
              />
            </div>
            <div className="varanda-settings-group">
              <CodeList
                language="javaScript"
                codes={draft.customJavaScript}
                onChange={(customJavaScript) => update({ customJavaScript })}
                onTypedChange={setHasTypedCode}
              />
            </div>
          </Panel>
          <ExportPanel
            {...attributesOf("export")}
            description={t("export.description")}
            aside={<span className="varanda-settings-badge">{t("settings.immediateActions")}</span>}
            settings={settings}
            hasUnsavedChanges={isChanged}
            unsavedSections={changed.map((id) => ({ id, title: sectionTitles[id] }))}
            onOpenSection={choose}
          />
        </div>
      </div>
      {/* Outside the form, because dialogs have forms of their own. */}
      {editedTheme && (
        <ThemeForm
          title={t("theme.edit", { name: editedTheme.name })}
          name={editedTheme.name}
          initialLook={resolveTheme(editedTheme.id, appearance.themes).look}
          request={(values) => updateTheme(editedTheme.id, values)}
          onClose={() => setOpenThemeForm(undefined)}
          onChangedChange={setHasThemeChanges}
        />
      )}
      {openThemeForm && "sourceId" in openThemeForm && (
        <ThemeForm
          title={t("theme.create")}
          name={openThemeForm.name}
          initialSourceId={openThemeForm.sourceId}
          sources={themeOptions.map(({ id, name }) => ({
            id,
            name,
            look: resolveTheme(id, appearance.themes).look,
          }))}
          request={addTheme}
          choose={changesWithTime ? undefined : chooseAtOnce}
          onClose={() => setOpenThemeForm(undefined)}
          onChangedChange={setHasThemeChanges}
        />
      )}
      {deletingTheme && (
        <ConfirmDialog
          title={t("actions.confirmDelete", { name: deletingTheme.name })}
          confirmLabel={t("actions.confirm")}
          cancelLabel={t("actions.cancel")}
          onCancel={() => setDeletingTheme(undefined)}
          onConfirm={() => {
            const { id } = deletingTheme;
            setDeletingTheme(undefined);
            removeTheme.mutate(id, {
              onSuccess: () => setDraft((current) => withoutTheme(current, id)),
            });
          }}
        />
      )}
      {viewedIntegration && (
        <IntegrationViewDialog
          integration={viewedIntegration}
          isDuplicating={copyIntegration.isPending}
          onDuplicate={handleDuplicateIntegration}
          onClose={() => setViewedIntegration(undefined)}
        />
      )}
      {reviewingIntegration && (
        <IntegrationImportDialog
          file={reviewingIntegration}
          existingNames={(integrationsQuery.data?.integrations ?? []).map(
            ({ definition }) => definition.name,
          )}
          isImporting={importIntegration.isPending}
          error={importIntegration.error}
          onAccept={(file) =>
            importIntegration.mutate(file, {
              onSuccess: () => setReviewingIntegration(undefined),
            })
          }
          onClose={() => {
            setReviewingIntegration(undefined);
            importIntegration.reset();
          }}
        />
      )}
      {openIntegrationForm && (
        <IntegrationForm
          edited={openIntegrationForm.edited}
          usedBy={
            page && openIntegrationForm.edited
              ? (servicesByIntegration.get(openIntegrationForm.edited.id) ?? [])
              : undefined
          }
          onClose={() => setOpenIntegrationForm(undefined)}
          onChangedChange={setHasIntegrationChanges}
        />
      )}
      {deletingIntegration && (
        <ConfirmDialog
          title={t("actions.confirmDelete", { name: deletingIntegration.definition.name })}
          confirmLabel={t("actions.confirm")}
          cancelLabel={t("actions.cancel")}
          onCancel={() => setDeletingIntegration(undefined)}
          onConfirm={() => {
            const { id } = deletingIntegration;
            setDeletingIntegration(undefined);
            removeIntegration.mutate(id);
          }}
        />
      )}
    </Screen>
  );
}
