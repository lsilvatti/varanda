import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAccessChange } from "../access.ts";
import { logOut } from "../api.ts";
import { ErrorMessage } from "../error-message.tsx";
import { QueryStatus } from "../query-status.tsx";
import { PageEditor } from "./page-editor.tsx";
import { PageView } from "./page-view.tsx";
import { usePage } from "./use-page.ts";

export function PageScreen() {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const page = usePage();
  const logout = useAccessChange(logOut);

  if (!page.data) return <QueryStatus query={page} />;

  return (
    <>
      <p>
        <button type="button" onClick={() => setIsEditing(!isEditing)}>
          {isEditing ? t("page.stopEditing") : t("page.edit")}
        </button>{" "}
        <Link to="/settings">{t("settings.title")}</Link>{" "}
        <button type="button" disabled={logout.isPending} onClick={() => logout.mutate()}>
          {t("page.logOut")}
        </button>
      </p>
      <ErrorMessage error={logout.error} />
      {isEditing ? <PageEditor page={page.data} /> : <PageView page={page.data} />}
    </>
  );
}
