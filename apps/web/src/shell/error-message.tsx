import { useTranslation } from "react-i18next";
import { ApiError } from "../api.ts";
import { ErrorText } from "../components/index.ts";

export function ErrorMessage({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <ErrorText>{t(`errors.${error instanceof ApiError ? error.code : "unreachable"}`)}</ErrorText>
  );
}
