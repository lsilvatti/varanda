import type { Page } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { Button, LinkButton, Panel, Plate } from "../components/index.ts";
import { CustomJavaScript } from "../custom-code/custom-javascript.tsx";
import { useSettings } from "../settings/use-settings.ts";
import { QueryStatus, Screen, TitleBar } from "../shell/index.ts";
import { PageEditor } from "./page-editor.tsx";
import { PageView } from "./page-view.tsx";
import { webSearchUrl, withServicesMatching } from "./search.ts";
import { SearchBox } from "./search-box.tsx";
import { usePage } from "./use-page.ts";

export function PageScreen() {
  // In the history, so that the browser's back button leaves the editor and the menu can open it.
  const isEditing = useLocation().state?.isEditing === true;
  const page = usePage();

  return isEditing ? <EditorScreen page={page.data} /> : <SearchablePage page={page.data} />;
}

function EditorScreen({ page }: { page: Page | undefined }) {
  const { t } = useTranslation();
  // At the top, which is always in sight, because what was moved may not be.
  const [error, setError] = useState<Error | null>(null);
  return (
    <Screen
      name="editor"
      error={error}
      bar={
        <TitleBar title={t("page.editing")}>
          <LinkButton to="/" replace variant="primary">
            {t("page.stopEditing")}
          </LinkButton>
        </TitleBar>
      }
    >
      {page ? <PageEditor page={page} onArrangeError={setError} /> : <PageStatus />}
    </Screen>
  );
}

const PageStatus = () => (
  <Panel>
    <QueryStatus query={usePage()} />
  </Panel>
);

const emptyPage: Page = { width: "normal", groups: [] };

function SearchablePage({ page }: { page: Page | undefined }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const settings = useSettings();

  const found = withServicesMatching(page ?? emptyPage, query);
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
      bar={
        <SearchBox query={query} disabled={!page} onChange={setQuery} onSubmit={openFirstResult} />
      }
    >
      {page ? <CustomJavaScript /> : <PageStatus />}
      {isSearching && !firstService && <Plate role="status">{t("search.noMatch")}</Plate>}
      {page && !isSearching && !firstService && <Invitation page={page} />}
      {firstService && <PageView page={found} />}
      {webUrl && (
        <Plate>
          <a href={webUrl} className="underline">
            {t("search.web", { query: query.trim() })}
          </a>
        </Plate>
      )}
    </Screen>
  );
}

function Invitation({ page }: { page: Page }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <Panel>
      <p>{t("page.empty")}</p>
      <Button
        variant="primary"
        className="self-start"
        onClick={() => navigate("/", { state: { isEditing: true } })}
      >
        {t(page.groups.length === 0 ? "page.addFirstGroup" : "page.addFirstService")}
      </Button>
    </Panel>
  );
}
