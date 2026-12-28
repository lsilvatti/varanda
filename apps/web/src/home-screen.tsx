import { useTranslation } from "react-i18next";
import { useAccessChange } from "./access.ts";
import { logOut } from "./api.ts";
import { ErrorMessage } from "./error-message.tsx";

export function HomeScreen() {
  const { t } = useTranslation();
  const logout = useAccessChange(logOut);

  return (
    <>
      <p>{t("home.empty")}</p>
      <ErrorMessage error={logout.error} />
      <button type="button" disabled={logout.isPending} onClick={() => logout.mutate()}>
        {t("home.logOut")}
      </button>
    </>
  );
}
