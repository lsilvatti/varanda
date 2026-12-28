import type { UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button, LoadingText } from "../components/index.ts";
import { ErrorMessage } from "./error-message.tsx";

/** Stands in for content that has not arrived: loading, or failed with a way to try again. */
export function QueryStatus({ query }: { query: UseQueryResult }) {
  const { t } = useTranslation();
  if (query.isPending) return <LoadingText>{t("app.loading")}</LoadingText>;
  return (
    <>
      <ErrorMessage error={query.error} />
      <Button variant="primary" className="self-start" onClick={() => query.refetch()}>
        {t("app.retry")}
      </Button>
    </>
  );
}
