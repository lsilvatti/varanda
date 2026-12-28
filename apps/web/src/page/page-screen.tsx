import type { Page } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAccessChange } from "../access.ts";
import { logOut } from "../api.ts";
import { CustomJavaScript } from "../custom-code/custom-javascript.tsx";
import { ErrorMessage } from "../error-message.tsx";
import { QueryStatus } from "../query-status.tsx";
import { Screen } from "../screen.tsx";
import { useSettings } from "../settings/use-settings.ts";
import { PageEditor } from "./page-editor.tsx";
import { PageMenu } from "./page-menu.tsx";
import { PageView } from "./page-view.tsx";
import { webSearchUrl, withServicesMatching } from "./search.ts";
import { SearchBox } from "./search-box.tsx";
import { usePage } from "./use-page.ts";

export function PageScreen() {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const page = usePage();

  if (!page.data) {
    return (
      <Screen name="page" top={null}>
        <QueryStatus query={page} />
      </Screen>
    );
  }
  if (!isEditing) return <SearchablePage page={page.data} onEdit={() => setIsEditing(true)} />;

  return (
    <Screen
      name="editor"
      top={
        <button
          type="button"
          className="bg-primary text-on-primary"
          onClick={() => setIsEditing(false)}
        >
          {t("page.stopEditing")}
        </button>
      }
    >
      <PageEditor page={page.data} />
    </Screen>
  );
}

function SearchablePage({ page, onEdit }: { page: Page; onEdit: () => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const settings = useSettings();
  const logout = useAccessChange(logOut);

  const found = withServicesMatching(page, query);
  const firstService = found.groups[0]?.services[0];
  const isSearching = query.trim() !== "";
  const webUrl = isSearching && settings.data && webSearchUrl(settings.data.searchEngine, query);

  function openFirstResult() {
    if (!isSearching) return;
    if (firstService) {
      window.open(firstService.url, settings.data?.opensInNewTab ? "_blank" : "_self", "noopener");
    } else if (webUrl) {
      window.location.assign(webUrl);
    }
  }

  return (
    <Screen
      name="page"
      top={
        <>
          <SearchBox query={query} onChange={setQuery} onSubmit={openFirstResult} />
          <PageMenu onEdit={onEdit} onLogOut={() => logout.mutate()} />
        </>
      }
    >
      <CustomJavaScript />
      <ErrorMessage error={logout.error} />
      {isSearching && !firstService && (
        <p role="status" className="self-start rounded-2xl bg-panel p-5">
          {t("search.noMatch")}
        </p>
      )}
      {!isSearching && !firstService && (
        <div className="varanda-panel flex flex-col items-start gap-4 rounded-2xl bg-panel p-5">
          <p>{t("page.empty")}</p>
          <button type="button" className="bg-primary text-on-primary" onClick={onEdit}>
            {t(page.groups.length === 0 ? "page.addFirstGroup" : "page.addFirstService")}
          </button>
        </div>
      )}
      {firstService && <PageView page={found} />}
      {webUrl && (
        <a href={webUrl} className="self-start rounded-xl bg-panel px-4 py-2.5 underline">
          {t("search.web", { query: query.trim() })}
        </a>
      )}
    </Screen>
  );
}
