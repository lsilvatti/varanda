import type { UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "./error-message.tsx";

/** Stands in for content that has not arrived: loading, or failed with a way to try again. */
export function QueryStatus({ query }: { query: UseQueryResult }) {
  const { t } = useTranslation();
  if (query.isPending) return <p>{t("app.loading")}</p>;
  return (
    <>
      <ErrorMessage error={query.error} />
      <button type="button" onClick={() => query.refetch()}>
        {t("app.retry")}
      </button>
    </>
  );
}
