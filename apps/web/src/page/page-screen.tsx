import type { Page } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAccessChange } from "../access.ts";
import { logOut } from "../api.ts";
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
      <Screen top={null}>
        <QueryStatus query={page} />
      </Screen>
    );
  }
  if (!isEditing) return <SearchablePage page={page.data} onEdit={() => setIsEditing(true)} />;

  return (
    <Screen
      top={
        <button type="button" className="bg-sea text-on-sea" onClick={() => setIsEditing(false)}>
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
    const url = firstService?.url ?? webUrl;
    if (isSearching && url) window.location.assign(url);
  }

  return (
    <Screen
      top={
        <>
          <SearchBox query={query} onChange={setQuery} onSubmit={openFirstResult} />
          <PageMenu onEdit={onEdit} onLogOut={() => logout.mutate()} />
        </>
      }
    >
      <ErrorMessage error={logout.error} />
      {isSearching && !firstService && <p role="status">{t("search.noMatch")}</p>}
      {(!isSearching || firstService) && <PageView page={found} />}
      {webUrl && (
        <a href={webUrl} className="self-start underline">
          {t("search.web", { query: query.trim() })}
        </a>
      )}
    </Screen>
  );
}
