import type { UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "./error-message.tsx";

/** Stands in for content that has not arrived: loading, or failed with a way to try again. */
export function QueryStatus({ query }: { query: UseQueryResult }) {
  const { t } = useTranslation();
  if (query.isPending)
    return <p className="self-start rounded-2xl bg-panel p-4">{t("app.loading")}</p>;
  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl bg-panel p-4">
      <ErrorMessage error={query.error} />
      <button type="button" className="bg-primary text-on-primary" onClick={() => query.refetch()}>
        {t("app.retry")}
      </button>
    </div>
  );
}
