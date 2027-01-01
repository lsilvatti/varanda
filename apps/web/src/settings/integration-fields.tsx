import type { UseQueryResult } from "@tanstack/react-query";
import {
  groupsOf,
  type Integration,
  type IntegrationCategory,
  integrationCategories,
  type Language,
  type Page,
} from "@varanda/contract";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  FileButton,
  HelpText,
  InputField,
  ItemList,
  ItemRow,
  ownUndo,
  Title,
} from "../components/index.ts";
import { CatalogIcon } from "../icons/catalog-icon.tsx";
import {
  categoryOfIntegration,
  integrationFiguresSummary,
  integrationIconOf,
  integrationIconQueryOf,
  normalizeForSearch,
} from "../page/block-catalog.ts";
import { ErrorMessage, QueryStatus } from "../shell/index.ts";
import { jsonFileTypes } from "./json-file.ts";

/** Names of the Services using each Integration, in the order they appear on the Page. */
export function servicesUsingIntegrations(page: Page | undefined): Map<string, string[]> {
  const byIntegration = new Map<string, string[]>();
  if (!page) return byIntegration;
  for (const group of groupsOf(page)) {
    for (const service of group.services) {
      const id = service.integration?.integrationId;
      if (!id) continue;
      const names = byIntegration.get(id) ?? [];
      names.push(service.name);
      byIntegration.set(id, names);
    }
  }
  return byIntegration;
}

type CategoryFilter = "all" | IntegrationCategory;

type Props = {
  integrations: Integration[] | undefined;
  query?: UseQueryResult;
  servicesByIntegration: ReadonlyMap<string, readonly string[]>;
  /** Of the last action on an Integration. */
  error?: Error | null;
  /** Name of the Integration just duplicated. */
  duplicatedName?: string | undefined;
  /** Name of the Integration just imported. */
  importedName?: string | undefined;
  isDuplicating?: boolean;
  isDeleting?: boolean;
  isExporting?: boolean;
  isReadingFile?: boolean;
  onCreateIntegration: () => void;
  onViewIntegration: (integration: Integration) => void;
  onEditIntegration: (integration: Integration) => void;
  onDuplicateIntegration: (integration: Integration) => void;
  onExportIntegration: (integration: Integration) => void;
  onImportIntegrationFile: (file: File) => void;
  onDeleteIntegration: (integration: Integration) => void;
};

export function IntegrationFields({
  integrations,
  query,
  servicesByIntegration,
  error = null,
  duplicatedName,
  importedName,
  isDuplicating = false,
  isDeleting = false,
  isExporting = false,
  isReadingFile = false,
  onCreateIntegration,
  onViewIntegration,
  onEditIntegration,
  onDuplicateIntegration,
  onExportIntegration,
  onImportIntegrationFile,
  onDeleteIntegration,
}: Props) {
  const { t, i18n } = useTranslation();
  const language: Language = i18n.language.startsWith("pt") ? "pt" : "en";
  const idPrefix = useId();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const readyMade = integrations?.filter(({ definition }) => definition.origin === "builtin") ?? [];
  const own = integrations?.filter(({ definition }) => definition.origin !== "builtin") ?? [];
  const hasFeedback = Boolean(error) || duplicatedName !== undefined || importedName !== undefined;
  const feedbackRef = useRef<HTMLDivElement>(null);

  // Keep action feedback in view even when triggered from Ready-made lower on the screen.
  useEffect(() => {
    if (!error && duplicatedName === undefined && importedName === undefined) return;
    feedbackRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [error, duplicatedName, importedName]);

  const categoriesPresent = integrationCategories.filter((cat) =>
    readyMade.some((item) => categoryOfIntegration(item) === cat),
  );
  const needle = normalizeForSearch(search);
  const filteredReadyMade = readyMade.filter((integration) => {
    const matchesCategory = category === "all" || categoryOfIntegration(integration) === category;
    if (!matchesCategory) return false;
    if (!needle) return true;
    const summary = integrationFiguresSummary(
      integration,
      language,
      t("block.catalog.listSummary"),
    );
    const catName = t(`block.catalog.categories.${categoryOfIntegration(integration)}`);
    return normalizeForSearch(`${integration.definition.name} ${summary} ${catName}`).includes(
      needle,
    );
  });

  if (!integrations && query) {
    return (
      <>
        <HelpText>{t("integrations.ownHelp")}</HelpText>
        <QueryStatus query={query} />
      </>
    );
  }

  return (
    <>
      <HelpText>{t("integrations.ownHelp")}</HelpText>
      <div className="varanda-settings-group">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <Title as="h4" size="small">
            {t("integrations.own")}
          </Title>
          <div className="flex flex-wrap items-center gap-2">
            <FileButton
              accept={jsonFileTypes}
              isBusy={isReadingFile}
              onFile={onImportIntegrationFile}
            >
              {t("integrations.import")}
            </FileButton>
            <Button variant="primary" onClick={onCreateIntegration}>
              {t("integrations.create")}
            </Button>
          </div>
        </div>
        {hasFeedback && (
          <div ref={feedbackRef} className="flex flex-col gap-2 scroll-mb-6">
            <ErrorMessage error={error} />
            {duplicatedName !== undefined && (
              <HelpText role="status">
                {t("integrations.duplicated", { name: duplicatedName })}
              </HelpText>
            )}
            {importedName !== undefined && (
              <HelpText role="status">
                {t("integrations.imported", { name: importedName })}
              </HelpText>
            )}
          </div>
        )}
        {own.length === 0 ? (
          <div className="varanda-settings-empty">
            <HelpText>{t("integrations.ownEmpty")}</HelpText>
          </div>
        ) : (
          <ItemList aria-label={t("integrations.own")}>
            {own.map((integration) => {
              const { name, origin } = integration.definition;
              const usedBy = servicesByIntegration.get(integration.id) ?? [];
              const isInUse = usedBy.length > 0;
              const inUseId = isInUse ? `${idPrefix}-in-use-${integration.id}` : undefined;
              const summary = integrationFiguresSummary(
                integration,
                language,
                t("block.catalog.listSummary"),
              );
              return (
                <ItemRow
                  key={integration.id}
                  name={name}
                  icon={
                    <CatalogIcon
                      iconQuery={integrationIconQueryOf(integration)}
                      fallback={integrationIconOf(integration.id, origin)}
                    />
                  }
                  note={t(`integrations.origins.${origin}`)}
                  detail={
                    isInUse ? (
                      <span id={inUseId}>{t("integrations.inUseBy", { services: usedBy })}</span>
                    ) : (
                      summary || undefined
                    )
                  }
                >
                  <Button
                    aria-label={t("actions.editNamed", { name })}
                    onClick={() => onEditIntegration(integration)}
                  >
                    {t("actions.edit")}
                  </Button>
                  <Button
                    aria-label={t("integrations.duplicateNamed", { name })}
                    disabled={isDuplicating}
                    onClick={() => onDuplicateIntegration(integration)}
                  >
                    {t("integrations.duplicate")}
                  </Button>
                  <Button
                    aria-label={t("integrations.exportNamed", { name })}
                    disabled={isExporting}
                    onClick={() => onExportIntegration(integration)}
                  >
                    {t("integrations.export")}
                  </Button>
                  <Button
                    variant="subtle-danger"
                    aria-label={t("actions.delete", { name })}
                    aria-describedby={inUseId}
                    disabled={isInUse || isDeleting}
                    onClick={() => onDeleteIntegration(integration)}
                  >
                    {t("actions.confirm")}
                  </Button>
                </ItemRow>
              );
            })}
          </ItemList>
        )}
      </div>

      <div className="varanda-settings-group">
        <div>
          <Title as="h4" size="small">
            {t("integrations.readyMade")}
          </Title>
          <HelpText>{t("integrations.readyMadeHelp")}</HelpText>
        </div>
        {readyMade.length > 3 && (
          <div className="varanda-settings-toolbar">
            <InputField
              type="search"
              {...ownUndo}
              label={t("integrations.filter")}
              placeholder={t("integrations.filterPlaceholder")}
              value={search}
              autoComplete="off"
              className="max-w-xs"
              onChange={(event) => setSearch(event.target.value)}
            />
            {categoriesPresent.length > 1 && (
              <fieldset className="varanda-settings-filters">
                <legend className="sr-only">{t("integrations.filterCategory")}</legend>
                <Button aria-pressed={category === "all"} onClick={() => setCategory("all")}>
                  {t("integrations.allCategories", { count: readyMade.length })}
                </Button>
                {categoriesPresent.map((cat) => {
                  const count = readyMade.filter(
                    (item) => categoryOfIntegration(item) === cat,
                  ).length;
                  return (
                    <Button
                      key={cat}
                      aria-pressed={category === cat}
                      onClick={() => setCategory(cat)}
                    >
                      {t(`block.catalog.categories.${cat}`)} ({count})
                    </Button>
                  );
                })}
              </fieldset>
            )}
          </div>
        )}
        {filteredReadyMade.length === 0 ? (
          <div className="varanda-settings-empty">
            <HelpText>{t("integrations.noFilterMatch", { query: search.trim() })}</HelpText>
            <Button
              onClick={() => {
                setSearch("");
                setCategory("all");
              }}
            >
              {t("block.catalog.clearSearch")}
            </Button>
          </div>
        ) : (
          <ItemList aria-label={t("integrations.readyMade")}>
            {filteredReadyMade.map((integration) => {
              const { name } = integration.definition;
              const summary = integrationFiguresSummary(
                integration,
                language,
                t("block.catalog.listSummary"),
              );
              return (
                <ItemRow
                  key={integration.id}
                  name={name}
                  icon={
                    <CatalogIcon
                      iconQuery={integrationIconQueryOf(integration)}
                      fallback={integrationIconOf(integration.id, "builtin")}
                    />
                  }
                  detail={summary || undefined}
                >
                  <Button
                    aria-label={t("integrations.viewNamed", { name })}
                    onClick={() => onViewIntegration(integration)}
                  >
                    {t("integrations.view")}
                  </Button>
                  <Button
                    aria-label={t("integrations.duplicateNamed", { name })}
                    disabled={isDuplicating}
                    onClick={() => onDuplicateIntegration(integration)}
                  >
                    {t("integrations.duplicate")}
                  </Button>
                </ItemRow>
              );
            })}
          </ItemList>
        )}
      </div>
    </>
  );
}
