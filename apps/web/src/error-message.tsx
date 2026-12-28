import { useTranslation } from "react-i18next";
import { ApiError } from "./api.ts";

export function ErrorMessage({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p role="alert" className="text-error">
      {t(`errors.${error instanceof ApiError ? error.code : "unreachable"}`)}
    </p>
  );
}
