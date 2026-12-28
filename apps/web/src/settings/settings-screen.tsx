import { type Settings, searchEngineSchema } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import { QueryStatus } from "../query-status.tsx";
import { Screen } from "../screen.tsx";
import { IdentitySection } from "./identity-section.tsx";
import { ThemeSection } from "./theme-section.tsx";
import { useSettings, useSettingsChange } from "./use-settings.ts";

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

  return (
    <Screen
      name="settings"
      top={
        <Link to="/" className="flex min-h-11 items-center rounded-xl bg-panel px-4 font-medium">
          {t("settings.back")}
        </Link>
      }
    >
      <h2 className="self-start rounded-xl bg-panel px-4 py-2 font-semibold text-2xl">
        {t("settings.title")}
      </h2>
      <IdentitySection />
      <ThemeSection />
      {settings.data ? <SettingsForm settings={settings.data} /> : <QueryStatus query={settings} />}
    </Screen>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const { t } = useTranslation();
  const save = useSettingsChange();

  return (
    <form
      className="flex max-w-md flex-col items-stretch gap-5 rounded-2xl bg-panel p-5"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        save.mutate({
          checkIntervalInSeconds: Number(fields.get("checkIntervalInSeconds")),
          searchEngine: searchEngineSchema.parse(fields.get("searchEngine")),
        });
      }}
    >
      <Field
        id="searchEngine"
        label={t("settings.searchEngine")}
        help={t("settings.searchEngineHelp")}
      >
        <select
          id="searchEngine"
          name="searchEngine"
          aria-describedby="searchEngine-help"
          defaultValue={settings.searchEngine}
        >
          {searchEngineSchema.options.map((engine) => (
            <option key={engine} value={engine}>
              {engineNames[engine]}
            </option>
          ))}
        </select>
      </Field>
      <Field id="checkIntervalInSeconds" label={t("settings.checkInterval")}>
        <input
          id="checkIntervalInSeconds"
          name="checkIntervalInSeconds"
          type="number"
          min={10}
          max={3600}
          defaultValue={settings.checkIntervalInSeconds}
          required
        />
      </Field>
      <ErrorMessage error={save.error} />
      {save.isSuccess && <p role="status">{t("settings.saved")}</p>}
      <button type="submit" disabled={save.isPending} className="self-start">
        {t("actions.save")}
      </button>
    </form>
  );
}
