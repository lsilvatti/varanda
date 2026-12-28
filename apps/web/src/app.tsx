import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { fetchInstallation } from "./api.ts";

export function App() {
  return (
    <main className="grid min-h-dvh place-content-center gap-3 bg-stone-50 p-6 text-center text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <h1 className="text-4xl font-semibold tracking-tight">Varanda</h1>
      <InstallationState />
    </main>
  );
}

function InstallationState() {
  const { t } = useTranslation();
  const installation = useQuery({ queryKey: ["installation"], queryFn: fetchInstallation });

  if (installation.isPending) return <p>{t("installation.loading")}</p>;

  if (installation.isError) {
    return (
      <div role="alert" className="grid justify-items-center gap-3">
        <p>{t("installation.failed")}</p>
        <button
          type="button"
          className="rounded-md border border-current px-4 py-2"
          onClick={() => installation.refetch()}
        >
          {t("actions.retry")}
        </button>
      </div>
    );
  }

  return (
    <p>
      {installation.data.state === "ready" ? t("installation.ready") : t("installation.needsSetup")}
    </p>
  );
}
