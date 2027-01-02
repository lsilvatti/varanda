import { defaultHeader, groupsOf, type Page } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { Actions, Button, Panel, Plate } from "../components/index.ts";
import { CustomJavaScript } from "../custom-code/custom-javascript.tsx";
import { askToUnlock, useIsUnlocked } from "../editing.ts";
import { useIntegrations } from "../integrations/use-integrations.ts";
import { useServiceSizes } from "../integrations/use-service-sizes.ts";
import { useSettings } from "../settings/use-settings.ts";
import { QueryStatus, Screen, useHeader } from "../shell/index.ts";
import { Weather } from "../weather/weather.tsx";
import { Clock } from "./clock.tsx";
import { EditorScreen, type FirstStep } from "./editor-screen.tsx";
import { PageView } from "./page-view.tsx";
import { webSearchUrl, withServicesMatching } from "./search.ts";
import { SearchBox } from "./search-box.tsx";
import { Shortcuts, shortcutsOf } from "./shortcuts.tsx";
import { usePage } from "./use-page.ts";

export function PageScreen() {
  // In the history, so that the browser's back button leaves the editor and the menu can open it.
  const { isEditing = false, adding } = useLocation().state ?? {};
  const page = usePage().data;
  const isUnlocked = useIsUnlocked();

  // It stays in the history when editing is locked again.
  if (isEditing && page && isUnlocked) return <EditorScreen page={page} adding={adding} />;
  return <SearchablePage page={page} />;
}

/** What the Page still waits for. Without the sizes, its Services would move once they arrived. */
function PageStatus({ hasPage }: { hasPage: boolean }) {
  const page = usePage();
  const integrations = useIntegrations(false);
  return (
    <Panel>
      <QueryStatus query={hasPage ? integrations : page} />
    </Panel>
  );
}

const emptyPage: Page = { width: "normal", header: defaultHeader, blocks: [] };

function SearchablePage({ page }: { page: Page | undefined }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const settings = useSettings();
  const { city, showsCityName } = useHeader().weather;

  const { isPending } = useServiceSizes(
    page ? groupsOf(page).flatMap(({ services }) => services) : [],
  );

  const found = withServicesMatching(page ?? emptyPage, query);
  const firstService = groupsOf(found)[0]?.services[0];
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
      top={{
        parts: {
          search: (
            <SearchBox
              query={query}
              disabled={!page}
              onChange={setQuery}
              onSubmit={openFirstResult}
            />
          ),
          clock: <Clock />,
          weather: city && <Weather city={city} showsCityName={showsCityName} />,
          shortcuts: page && shortcutsOf(page).length > 0 && <Shortcuts page={page} />,
        },
      }}
    >
      {page && !isPending ? <CustomJavaScript /> : <PageStatus hasPage={page !== undefined} />}
      {isSearching && !firstService && <Plate role="status">{t("search.noMatch")}</Plate>}
      {page && found.blocks.length === 0 && !isSearching && <Invitation page={page} />}
      {found.blocks.length > 0 && !isPending && <PageView page={found} isSearching={isSearching} />}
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

  const isUnlocked = useIsUnlocked();
  function add(adding: FirstStep) {
    const open = () => navigate("/", { state: { isEditing: true, adding }, viewTransition: true });
    if (isUnlocked) open();
    else askToUnlock(open);
  }
  // Empty Groups are not shown, so a Page without anything to show can still have Blocks.
  const hasNoBlocks = page.blocks.length === 0;
  return (
    <Panel>
      <p>{t(hasNoBlocks ? "page.emptyForAdministrator" : "page.empty")}</p>
      <Actions>
        {hasNoBlocks && <Button onClick={() => add("server")}>{t("page.addServer")}</Button>}
        <Button variant="primary" onClick={() => add("service")}>
          {t(groupsOf(page).length === 0 ? "page.addFirstGroup" : "page.addFirstService")}
        </Button>
      </Actions>
    </Panel>
  );
}
