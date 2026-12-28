import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Settings } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { fetchSettings, saveSettings } from "../api.ts";
import { ErrorMessage } from "../error-message.tsx";
import { QueryStatus } from "../query-status.tsx";

const queryKey = ["settings"];

export function SettingsScreen() {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey, queryFn: fetchSettings });

  return (
    <>
      <h2>{t("settings.title")}</h2>
      {settings.data ? <SettingsForm settings={settings.data} /> : <QueryStatus query={settings} />}
      <p>
        <Link to="/">{t("settings.back")}</Link>
      </p>
    </>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: saveSettings,
    onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        save.mutate({
          ...settings,
          checkIntervalInSeconds: Number(fields.get("checkIntervalInSeconds")),
        });
      }}
    >
      <p>
        <label htmlFor="checkIntervalInSeconds">{t("settings.checkInterval")}</label>{" "}
        <input
          id="checkIntervalInSeconds"
          name="checkIntervalInSeconds"
          type="number"
          min={10}
          max={3600}
          defaultValue={settings.checkIntervalInSeconds}
          required
        />
      </p>
      <ErrorMessage error={save.error} />
      {save.isSuccess && <p role="status">{t("settings.saved")}</p>}
      <button type="submit" disabled={save.isPending}>
        {t("actions.save")}
      </button>
    </form>
  );
}
