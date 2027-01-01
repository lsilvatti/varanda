import type { Group, Integration, Language, Server, Service } from "@varanda/contract";
import { useEffect, useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Actions,
  Button,
  CheckboxField,
  ChoiceField,
  Dialog,
  Disclosure,
  HelpText,
  Icon,
  InputField,
  ownUndo,
  SelectField,
} from "../components/index.ts";
import { CatalogIcon } from "../icons/catalog-icon.tsx";
import { IntegrationFields } from "../integrations/integration-fields.tsx";
import { chosenIntegration } from "../integrations/service-connection.ts";
import { useIntegrations } from "../integrations/use-integrations.ts";
import { ServerConnectionFields } from "../servers/server-fields.tsx";
import { addressOf } from "../settings-address.ts";
import { QueryStatus } from "../shell/index.ts";
import {
  buildCatalogSections,
  type CatalogCategoryId,
  type CatalogEntry,
  catalogIconOf,
  catalogIconQueryOf,
  categoryOfIntegration,
  integrationFiguresSummary,
  newGroupChoice,
  suggestedGroupChoice,
} from "./block-catalog.ts";
import { AddressField, IsComplaining, NameField } from "./checked-fields.tsx";
import {
  isBlockIncomplete,
  isIncomplete,
  isName,
  newGroup,
  newServer,
  newService,
} from "./page-changes.ts";

export type CatalogRequest =
  | { mode: "block" }
  | { mode: "service"; groupId: string }
  | { mode: "swap"; serviceId: string; currentIntegrationId: string | null };

export type CatalogResult =
  | { kind: "group"; group: Group }
  | { kind: "server"; server: Server }
  | { kind: "service"; groupId: string; newGroup?: Group; service: Service }
  | { kind: "swap"; serviceId: string; integration: Integration | null };

type Props = {
  request: CatalogRequest;
  groups: Group[];
  onComplete: (result: CatalogResult) => void;
  onClose: () => void;
};

type Step =
  | { kind: "catalog" }
  | { kind: "group"; group: Group }
  | { kind: "server"; server: Server }
  | { kind: "plain-service"; service: Service }
  | {
      kind: "integration";
      integration: Integration;
      service: Service;
      groupChoice: string;
      newGroupName: string;
    };

const exampleAddress = "http://192.168.1.20:8096";

/**
 * Two-step dialog for adding a Block, adding a Service to a Group, or swapping a Service's
 * Integration: Step 1 searches categorized options with icons; Step 2 configures and optionally
 * tests the chosen option before inserting it on the Page.
 */
export function BlockCatalogDialog({ request, groups, onComplete, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const language: Language = i18n.language.startsWith("pt") ? "pt" : "en";
  const formId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const configForm = useRef<HTMLFormElement>(null);

  const query = useIntegrations();
  const integrations = query.data?.integrations ?? [];

  const [step, setStep] = useState<Step>({ kind: "catalog" });
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [complaints, setComplaints] = useState(0);

  const lockedGroup =
    request.mode === "service" ? groups.find(({ id }) => id === request.groupId) : undefined;

  const entryMeta = (entry: CatalogEntry) => {
    switch (entry.kind) {
      case "group":
        return {
          name: t("block.catalog.groupName"),
          description: t("block.catalog.groupDescription"),
          origin: undefined,
        };
      case "server":
        return {
          name: t("block.catalog.serverName"),
          description: t("block.catalog.serverDescription"),
          origin: undefined,
        };
      case "plain-service":
        return {
          name: t("block.catalog.plainServiceName"),
          description: t("block.catalog.plainServiceDescription"),
          origin: undefined,
        };
      case "none":
        return {
          name: t("block.catalog.noneName"),
          description: t("block.catalog.noneDescription"),
          origin: undefined,
        };
      case "integration": {
        const { definition } = entry.integration;
        return {
          name: definition.name,
          description: integrationFiguresSummary(
            entry.integration,
            language,
            t("block.catalog.listSummary"),
          ),
          origin:
            definition.origin === "builtin"
              ? undefined
              : t(`integrations.origins.${definition.origin}`),
        };
      }
    }
  };

  const sections = buildCatalogSections({
    mode: request.mode,
    integrations,
    hasCurrentIntegration: request.mode === "swap" && Boolean(request.currentIntegrationId),
    query: search,
    textOf: (entry, category) => {
      const meta = entryMeta(entry);
      return [
        meta.name,
        meta.description,
        meta.origin ?? "",
        t(`block.catalog.categories.${category}`),
      ].join(" ");
    },
  });

  const flatEntries = sections.flatMap(({ entries }) => entries);
  const clampedActive =
    flatEntries.length === 0 ? -1 : Math.min(activeIndex, flatEntries.length - 1);

  // Focus from the parent rendering Dialog, since Dialog calls showModal() in useLayoutEffect.
  useEffect(() => {
    if (step.kind === "catalog") {
      searchInput.current?.focus();
    } else {
      const firstInput = configForm.current?.querySelector<HTMLElement>(
        'input:not([type="radio"]):not([type="checkbox"])',
      );
      firstInput?.focus();
    }
  }, [step.kind]);

  useEffect(() => {
    if (complaints === 0) return;
    configForm.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [complaints]);

  function finish(result: CatalogResult) {
    dialog.current?.close();
    onComplete(result);
  }

  function pickEntry(entry: CatalogEntry) {
    setComplaints(0);
    if (request.mode === "swap") {
      finish({
        kind: "swap",
        serviceId: request.serviceId,
        integration: entry.kind === "integration" ? entry.integration : null,
      });
      return;
    }

    if (entry.kind === "group") {
      setStep({ kind: "group", group: newGroup() });
      return;
    }
    if (entry.kind === "server") {
      setStep({ kind: "server", server: newServer() });
      return;
    }
    if (entry.kind === "plain-service") {
      setStep({ kind: "plain-service", service: newService() });
      return;
    }
    if (entry.kind === "integration") {
      const blank = newService();
      const service: Service = {
        ...blank,
        name: entry.integration.definition.name,
        shownAs: "banner",
        integration: chosenIntegration(
          blank,
          undefined,
          entry.integration.id,
          entry.integration.definition,
        ),
      };
      const category = categoryOfIntegration(entry.integration);
      const defaultGroupName = t(`block.catalog.defaultGroups.${category}`);
      const groupChoice =
        request.mode === "service"
          ? request.groupId
          : suggestedGroupChoice(groups, defaultGroupName);
      setStep({
        kind: "integration",
        integration: entry.integration,
        service,
        groupChoice,
        newGroupName: defaultGroupName,
      });
    }
  }

  function submitConfig() {
    if (step.kind === "group") {
      if (isBlockIncomplete(step.group)) return setComplaints((count) => count + 1);
      return finish({ kind: "group", group: step.group });
    }
    if (step.kind === "server") {
      if (isBlockIncomplete(step.server)) return setComplaints((count) => count + 1);
      return finish({ kind: "server", server: step.server });
    }
    if (step.kind === "plain-service") {
      if (isIncomplete(step.service) || request.mode !== "service") {
        return setComplaints((count) => count + 1);
      }
      return finish({ kind: "service", groupId: request.groupId, service: step.service });
    }
    if (step.kind === "integration") {
      const createsGroup =
        request.mode === "block" && (groups.length === 0 || step.groupChoice === newGroupChoice);
      if (isIncomplete(step.service) || (createsGroup && !isName(step.newGroupName))) {
        return setComplaints((count) => count + 1);
      }
      if (createsGroup) {
        const created: Group = { ...newGroup(), name: step.newGroupName.trim() };
        return finish({
          kind: "service",
          groupId: created.id,
          newGroup: created,
          service: step.service,
        });
      }
      const groupId = request.mode === "service" ? request.groupId : step.groupChoice;
      return finish({ kind: "service", groupId, service: step.service });
    }
  }

  const catalogTitle =
    request.mode === "block"
      ? t("block.catalog.title")
      : request.mode === "service"
        ? t("block.catalog.titleForGroup", { group: lockedGroup?.name || t("group.new") })
        : t("block.catalog.titleSwap");

  const stepTitle =
    step.kind === "catalog"
      ? catalogTitle
      : step.kind === "group"
        ? t("block.catalog.configure", { name: t("block.catalog.groupName") })
        : step.kind === "server"
          ? t("block.catalog.configure", { name: t("block.catalog.serverName") })
          : step.kind === "plain-service"
            ? t("block.catalog.configure", { name: t("block.catalog.plainServiceName") })
            : t("block.catalog.configure", { name: step.integration.definition.name });

  const stepTools =
    step.kind === "catalog" ? (
      request.mode !== "swap" ? (
        <span className="varanda-catalog-step">
          {t("block.catalog.step", { current: 1, total: 2 })}
        </span>
      ) : undefined
    ) : (
      <>
        <Button
          variant="quiet"
          onClick={() => {
            setComplaints(0);
            setStep({ kind: "catalog" });
          }}
        >
          <Icon name="back" />
          {t("block.catalog.back")}
        </Button>
        <span className="varanda-catalog-step">
          {t("block.catalog.step", { current: 2, total: 2 })}
        </span>
      </>
    );

  const submitLabel =
    step.kind === "group"
      ? t("block.catalog.addGroup")
      : step.kind === "server"
        ? t("block.catalog.addServer")
        : step.kind === "plain-service"
          ? t("block.catalog.addService")
          : request.mode === "service" && lockedGroup
            ? t("block.catalog.addToGroup", { group: lockedGroup.name || t("group.new") })
            : t("block.catalog.addToPage");

  return (
    <Dialog
      ref={dialog}
      size="large"
      title={stepTitle}
      tools={stepTools}
      className="varanda-catalog-dialog"
      onClose={onClose}
      footer={
        step.kind === "catalog" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <HelpText>
              <Trans
                i18nKey="block.catalog.settingsHint"
                components={{
                  settings: (
                    <Link to={addressOf("integrations")} viewTransition className="underline" />
                  ),
                }}
              />
            </HelpText>
            <Actions>
              <Button onClick={() => dialog.current?.close()}>{t("actions.cancel")}</Button>
            </Actions>
          </div>
        ) : (
          <Actions>
            <Button onClick={() => dialog.current?.close()}>{t("actions.cancel")}</Button>
            <Button type="submit" form={formId} variant="primary">
              {submitLabel}
            </Button>
          </Actions>
        )
      }
    >
      {step.kind === "catalog" ? (
        <div className="flex flex-col gap-4">
          <div className="varanda-catalog-search">
            <InputField
              ref={searchInput}
              type="search"
              {...ownUndo}
              label={t("block.catalog.searchLabel")}
              placeholder={t("block.catalog.searchPlaceholder")}
              value={search}
              autoComplete="off"
              onChange={(event) => {
                setSearch(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(event) => {
                if (flatEntries.length === 0) return;
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActiveIndex((current) => Math.min(flatEntries.length - 1, current + 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActiveIndex((current) => Math.max(0, current - 1));
                } else if (event.key === "Enter" && clampedActive >= 0) {
                  event.preventDefault();
                  const entry = flatEntries[clampedActive];
                  if (entry) pickEntry(entry);
                }
              }}
            />
          </div>
          {!query.data && <QueryStatus query={query} />}
          {sections.length === 0 ? (
            <div className="flex flex-col items-start gap-2 py-4">
              <p className="font-medium">{t("block.catalog.noMatch", { query: search.trim() })}</p>
              <HelpText>{t("block.catalog.noMatchHelp")}</HelpText>
              <Button
                onClick={() => {
                  setSearch("");
                  setActiveIndex(0);
                  searchInput.current?.focus();
                }}
              >
                {t("block.catalog.clearSearch")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {sections.map((section) => (
                <CatalogCategorySection
                  key={section.id}
                  id={section.id}
                  entries={section.entries}
                  activeEntry={clampedActive >= 0 ? flatEntries[clampedActive] : undefined}
                  entryMeta={entryMeta}
                  onPick={pickEntry}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <form
          ref={configForm}
          id={formId}
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submitConfig();
          }}
        >
          <IsComplaining value={complaints > 0}>
            {step.kind === "group" && (
              <NameField
                label={t("group.name")}
                value={step.group.name}
                onChange={(event) =>
                  setStep({ ...step, group: { ...step.group, name: event.target.value } })
                }
              />
            )}

            {step.kind === "server" && (
              <>
                <NameField
                  label={t("server.name")}
                  value={step.server.name}
                  onChange={(event) =>
                    setStep({ ...step, server: { ...step.server, name: event.target.value } })
                  }
                />
                <ServerConnectionFields
                  server={step.server}
                  onChange={(values) => setStep({ ...step, server: { ...step.server, ...values } })}
                />
              </>
            )}

            {step.kind === "plain-service" && (
              <>
                <NameField
                  label={t("service.name")}
                  value={step.service.name}
                  onChange={(event) =>
                    setStep({ ...step, service: { ...step.service, name: event.target.value } })
                  }
                />
                <AddressField
                  label={t("service.link")}
                  example={exampleAddress}
                  value={step.service.url}
                  required
                  onChange={(event) =>
                    setStep({ ...step, service: { ...step.service, url: event.target.value } })
                  }
                />
                <ChoiceField
                  label={t("service.shownAs")}
                  options={[
                    { value: "banner", label: t("service.banner") },
                    { value: "tile", label: t("service.tile") },
                  ]}
                  value={step.service.shownAs}
                  onChange={(shownAs) =>
                    setStep({ ...step, service: { ...step.service, shownAs } })
                  }
                />
              </>
            )}

            {step.kind === "integration" && (
              <>
                <NameField
                  label={t("service.name")}
                  help={t("block.catalog.prefilledHelp", {
                    name: step.integration.definition.name,
                  })}
                  value={step.service.name}
                  onChange={(event) =>
                    setStep({ ...step, service: { ...step.service, name: event.target.value } })
                  }
                />
                {request.mode === "block" && (
                  <>
                    {groups.length > 0 ? (
                      <SelectField
                        label={t("block.catalog.targetGroup")}
                        value={step.groupChoice}
                        onChange={(event) => setStep({ ...step, groupChoice: event.target.value })}
                      >
                        {groups.map(({ id, name }) => (
                          <option key={id} value={id}>
                            {name || t("group.new")}
                          </option>
                        ))}
                        <option value={newGroupChoice}>{t("block.catalog.createNewGroup")}</option>
                      </SelectField>
                    ) : (
                      <HelpText>{t("block.catalog.firstGroupHelp")}</HelpText>
                    )}
                    {(groups.length === 0 || step.groupChoice === newGroupChoice) && (
                      <NameField
                        label={t("block.catalog.newGroupName")}
                        value={step.newGroupName}
                        onChange={(event) => setStep({ ...step, newGroupName: event.target.value })}
                      />
                    )}
                  </>
                )}
                <AddressField
                  label={t("service.link")}
                  example={exampleAddress}
                  value={step.service.url}
                  required
                  onChange={(event) =>
                    setStep({ ...step, service: { ...step.service, url: event.target.value } })
                  }
                />
                <IntegrationFields
                  service={step.service}
                  saved={undefined}
                  definition={step.integration.definition}
                  onChange={(values) =>
                    setStep({ ...step, service: { ...step.service, ...values } })
                  }
                />
                <Disclosure
                  label={t("block.catalog.advancedConnection")}
                  mark={
                    step.service.checkAddress || step.service.acceptsInvalidCertificate
                      ? t("server.customized")
                      : undefined
                  }
                >
                  <AddressField
                    label={t("service.checkAddress")}
                    help={t("service.checkAddressHelp")}
                    example={exampleAddress}
                    value={step.service.checkAddress ?? ""}
                    onChange={(event) =>
                      setStep({
                        ...step,
                        service: { ...step.service, checkAddress: event.target.value || null },
                      })
                    }
                  />
                  <CheckboxField
                    label={t("service.acceptsInvalidCertificate")}
                    checked={step.service.acceptsInvalidCertificate}
                    onChange={(event) =>
                      setStep({
                        ...step,
                        service: {
                          ...step.service,
                          acceptsInvalidCertificate: event.target.checked,
                        },
                      })
                    }
                  />
                </Disclosure>
              </>
            )}
          </IsComplaining>
        </form>
      )}
    </Dialog>
  );
}

type SectionProps = {
  id: CatalogCategoryId;
  entries: CatalogEntry[];
  activeEntry: CatalogEntry | undefined;
  entryMeta: (entry: CatalogEntry) => {
    name: string;
    description: string;
    origin: string | undefined;
  };
  onPick: (entry: CatalogEntry) => void;
};

function CatalogCategorySection({ id, entries, activeEntry, entryMeta, onPick }: SectionProps) {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="varanda-catalog-section">
      <h3 id={headingId} className="varanda-catalog-category">
        {t(`block.catalog.categories.${id}`)}
      </h3>
      <ul className="varanda-catalog-list">
        {entries.map((entry) => {
          const meta = entryMeta(entry);
          const isActive = activeEntry?.id === entry.id && activeEntry.kind === entry.kind;
          return (
            <li key={`${entry.kind}-${entry.id}`}>
              <button
                type="button"
                className="varanda-catalog-item"
                data-active={isActive || undefined}
                onClick={() => onPick(entry)}
              >
                <CatalogIcon
                  iconQuery={catalogIconQueryOf(entry)}
                  fallback={catalogIconOf(entry)}
                />
                <span className="varanda-catalog-item-text">
                  <span className="varanda-catalog-item-head">
                    <span className="varanda-catalog-item-name">{meta.name}</span>
                    {meta.origin && <span className="varanda-catalog-origin">{meta.origin}</span>}
                  </span>
                  <span className="varanda-catalog-item-description">{meta.description}</span>
                </span>
                <Icon name="right" className="text-muted" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
