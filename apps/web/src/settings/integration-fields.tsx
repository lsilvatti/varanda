import type { UseQueryResult } from "@tanstack/react-query";
import {
  groupsOf,
  type Integration,
  integrationIntervalChoices,
  type Page,
} from "@varanda/contract";
import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  ChoiceField,
  FileButton,
  HelpText,
  ItemList,
  ItemRow,
  Title,
} from "../components/index.ts";
import { ErrorMessage, QueryStatus } from "../shell/index.ts";
import type { Draft } from "./draft.ts";
import { jsonFileTypes } from "./json-file.ts";

/** Those offered, and the saved one when an Import brought another. */
const intervalOptions = (chosen: number) =>
  [...new Set([...integrationIntervalChoices, chosen])].sort((one, other) => one - other);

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

type Props = {
  draft: Draft;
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
  onChange: (values: Partial<Draft>) => void;
  onCreateIntegration: () => void;
  onViewIntegration: (integration: Integration) => void;
  onEditIntegration: (integration: Integration) => void;
  onDuplicateIntegration: (integration: Integration) => void;
  onExportIntegration: (integration: Integration) => void;
  onImportIntegrationFile: (file: File) => void;
  onDeleteIntegration: (integration: Integration) => void;
};

export function IntegrationFields({
  draft,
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
  onChange,
  onCreateIntegration,
  onViewIntegration,
  onEditIntegration,
  onDuplicateIntegration,
  onExportIntegration,
  onImportIntegrationFile,
  onDeleteIntegration,
}: Props) {
  const { t } = useTranslation();
  const idPrefix = useId();
  const readyMade = integrations?.filter(({ definition }) => definition.origin === "builtin") ?? [];
  const own = integrations?.filter(({ definition }) => definition.origin !== "builtin") ?? [];
  const hasFeedback = Boolean(error) || duplicatedName !== undefined || importedName !== undefined;
  const feedbackRef = useRef<HTMLDivElement>(null);

  // Keep action feedback in view even when triggered from Ready-made or lower in the list.
  useEffect(() => {
    if (!error && duplicatedName === undefined && importedName === undefined) return;
    feedbackRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [error, duplicatedName, importedName]);

  return (
    <>
      <ChoiceField
        className="max-w-xs"
        label={t("settings.integrationInterval")}
        help={t("settings.integrationIntervalHelp")}
        options={intervalOptions(draft.integrationInterval).map((seconds) => ({
          value: String(seconds),
          label:
            seconds < 60 || seconds % 60 !== 0
              ? t("settings.seconds", { seconds })
              : t("settings.minutes", { minutes: seconds / 60 }),
        }))}
        value={String(draft.integrationInterval)}
        onChange={(seconds) => onChange({ integrationInterval: Number(seconds) })}
      />
      <div className="flex flex-col gap-5 border-line border-t pt-5">
        <HelpText>{t("integrations.ownHelp")}</HelpText>
        {!integrations && query ? (
          <QueryStatus query={query} />
        ) : (
          <>
            <div className="flex flex-col gap-3">
              <Title as="h4" size="small">
                {t("integrations.readyMade")}
              </Title>
              <ItemList aria-label={t("integrations.readyMade")}>
                {readyMade.map((integration) => {
                  const { name } = integration.definition;
                  return (
                    <ItemRow
                      key={integration.id}
                      name={name}
                      note={t("integrations.origins.builtin")}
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
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <Title as="h4" size="small">
                  {t("integrations.own")}
                </Title>
                <div className="flex flex-wrap items-center gap-2">
                  <FileButton
                    accept={jsonFileTypes}
                    disabled={isReadingFile}
                    onFile={onImportIntegrationFile}
                  >
                    {t("integrations.import")}
                  </FileButton>
                  <Button onClick={onCreateIntegration}>{t("integrations.create")}</Button>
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
                <HelpText>{t("integrations.ownEmpty")}</HelpText>
              ) : (
                <ItemList aria-label={t("integrations.own")}>
                  {own.map((integration) => {
                    const { name, origin } = integration.definition;
                    const usedBy = servicesByIntegration.get(integration.id) ?? [];
                    const isInUse = usedBy.length > 0;
                    const inUseId = isInUse ? `${idPrefix}-in-use-${integration.id}` : undefined;
                    return (
                      <ItemRow
                        key={integration.id}
                        name={name}
                        note={t(`integrations.origins.${origin}`)}
                        detail={
                          isInUse ? (
                            <span id={inUseId}>
                              {t("integrations.inUseBy", { services: usedBy })}
                            </span>
                          ) : undefined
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
          </>
        )}
      </div>
    </>
  );
}
