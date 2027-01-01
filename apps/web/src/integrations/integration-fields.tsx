import { useMutation } from "@tanstack/react-query";
import {
  hasSecret,
  type Integration,
  type IntegrationDefinition,
  type IntegrationTest,
  integrationTestRequestSchema,
  type Language,
  type Service,
  type ServiceIntegration,
  type SessionLogin,
  sessionLogins,
  textIn,
} from "@varanda/contract";
import { type Ref, useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { testIntegration } from "../api.ts";
import {
  Button,
  CheckboxField,
  Disclosure,
  ErrorText,
  HelpText,
  InputField,
} from "../components/index.ts";
import { CatalogIcon } from "../icons/catalog-icon.tsx";
import { integrationIconOf, integrationIconQueryOf } from "../page/block-catalog.ts";
import { ErrorMessage, QueryStatus } from "../shell/index.ts";
import { textOn } from "../theme/color.ts";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { useMeasures } from "../use-measures.ts";
import { IntegrationRows } from "./integration-rows.tsx";
import { askedAddressOf, integrationToSend, isSavedConnection } from "./service-connection.ts";
import { useIntegrationFailure, useRecordIntegrationTest } from "./use-integration-report.ts";
import { useIntegrations } from "./use-integrations.ts";

type Props = {
  service: Service;
  /** As it is on the server, which has its stored key. */
  saved: Service | undefined;
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Service>, action: string) => void;
};

type SummaryProps = {
  service: Service;
  saved: Service | undefined;
  groupName: string;
  onChange: (values: Partial<Service>, action: string) => void;
  onChooseIntegration: () => void;
};

/**
 * Compact summary of the Service at the top of its panel: Integration identity, Group/mode,
 * stored-secret badge, and a button to open the searchable Integration catalog.
 */
export function ServiceSummaryCard({
  service,
  saved,
  groupName,
  onChange,
  onChooseIntegration,
}: SummaryProps) {
  const { t } = useTranslation();
  const { palette } = useCurrentTheme();
  const query = useIntegrations();
  const integration = service.integration;
  const matched = integration
    ? query.data?.integrations.find(({ id }) => id === integration.integrationId)
    : undefined;
  const name = matched?.definition.name ?? integration?.integrationId ?? t("service.plain");
  const modeLabel = t(service.shownAs === "banner" ? "service.banner" : "service.tile");
  const icon = matched
    ? integrationIconOf(matched.id, matched.definition.origin)
    : integration
      ? "puzzle"
      : "link";
  const iconQuery = matched ? integrationIconQueryOf(matched) : integration?.integrationId;
  const isOnDark = textOn(palette.panel) === "#ffffff";

  const sent = integration ? integrationToSend(service, integration, saved) : undefined;
  const showsStoredBadge =
    sent &&
    matched &&
    hasSecret(sent) &&
    (matched.definition.key.kind === "session"
      ? Object.values(sent.credentials).some(({ kind }) => kind === "stored")
      : sent.key.kind === "stored");

  const shownSummary =
    integration && matched ? figuresSummaryChip(integration, matched.definition, t) : undefined;

  return (
    <>
      <div className="varanda-panel-summary">
        <div className="varanda-panel-summary-head">
          <CatalogIcon
            storedIcon={service.icon}
            iconQuery={iconQuery}
            fallback={icon}
            isOnDark={isOnDark}
          />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-tight">{name}</p>
            <p className="varanda-help">
              {groupName} · {modeLabel}
            </p>
          </div>
          <Button onClick={onChooseIntegration}>
            {t(integration ? "integration.change" : "integration.addAction")}
          </Button>
        </div>
        {(showsStoredBadge || shownSummary) && (
          <div className="varanda-panel-chips">
            {showsStoredBadge && matched && (
              <span className="varanda-panel-chip">
                {t(
                  matched.definition.key.kind === "session"
                    ? "integration.storedLogin"
                    : "integration.storedKey",
                )}
              </span>
            )}
            {shownSummary && <span className="varanda-panel-chip">{shownSummary}</span>}
          </div>
        )}
      </div>
      {integration && service.shownAs === "tile" && (
        <div className="varanda-panel-notice">
          <p>{t("integration.onlyBanner")}</p>
          <Button onClick={() => onChange({ shownAs: "banner" }, "shownAs")}>
            {t("integration.switchToBanner")}
          </Button>
        </div>
      )}
      {!query.data && integration && <QueryStatus query={query} />}
    </>
  );
}

/** What the chosen Integration needs, what it shows, and a way to try it before saving. */
export function IntegrationFields({
  service,
  saved,
  onChange,
  definition: providedDefinition,
}: Props & { definition?: Integration["definition"] }) {
  const { t, i18n } = useTranslation();
  const { integration } = service;
  const query = useIntegrations();
  const definition =
    providedDefinition ??
    query.data?.integrations.find(({ id }) => id === integration?.integrationId)?.definition;
  if (!integration || !definition) return null;
  const language: Language = i18n.language.startsWith("pt") ? "pt" : "en";
  const change = (values: Partial<ServiceIntegration>, action: string) =>
    onChange({ integration: { ...integration, ...values } }, action);
  const sent = integrationToSend(service, integration, saved);
  const address = askedAddressOf(service);
  const { key } = definition;
  return (
    <>
      {address && <HelpText>{t("integration.asks", { address })}</HelpText>}
      {key.kind === "session" ? (
        <LoginFields
          login={key.login}
          stored={integration.credentials}
          sent={sent.credentials}
          onChange={(credentials, action) => change({ credentials }, action)}
        />
      ) : (
        key.kind !== "none" && (
          <KeyField
            name={definition.name}
            stored={integration.key}
            sent={sent.key}
            onChange={(key, action) => change({ key }, action)}
          />
        )
      )}
      {definition.extraFields.map((field) => (
        <InputField
          key={field.name}
          label={textIn(field.label, language)}
          help={field.help && textIn(field.help, language)}
          placeholder={field.default}
          maxLength={200}
          autoComplete="off"
          value={integration.extraFields[field.name] ?? ""}
          onChange={({ target: { value } }) => {
            const { [field.name]: _previous, ...others } = integration.extraFields;
            change(
              { extraFields: value ? { ...others, [field.name]: value } : others },
              `integration ${field.name}`,
            );
          }}
        />
      ))}
      <TestedFigures
        // Another Integration has other figures, and its own test.
        key={integration.integrationId}
        service={service}
        saved={saved}
        integration={sent}
        definition={definition}
        onChange={change}
      />
    </>
  );
}

type Secret = ServiceIntegration["key"];

type SecretProps = {
  ref?: Ref<HTMLInputElement> | undefined;
  label: string;
  help: string;
  /** Anything but a password can be read while it is typed. */
  type: "password" | "text";
  /** As the draft has it. */
  stored: Secret;
  /** As the server would take it, which differs once the stored one no longer applies. */
  sent: Secret;
  onChange: (secret: Secret) => void;
};

function SecretField({ stored, sent, type, onChange, ...field }: SecretProps) {
  return (
    <InputField
      {...field}
      type={type}
      value={stored.kind === "typed" ? stored.text : ""}
      placeholder={sent.kind === "stored" ? "••••••••" : undefined}
      maxLength={200}
      autoComplete={type === "password" ? "new-password" : "off"}
      onChange={({ target: { value: text } }) =>
        onChange(text ? { kind: "typed", text } : { kind: "none" })
      }
    />
  );
}

/** What its help says of it. */
function stateOf(stored: Secret, sent: Secret) {
  if (stored.kind === "stored" && sent.kind === "missing") return "moved";
  return sent.kind === "typed" ? "none" : sent.kind;
}

type KeyProps = {
  /** Of the Integration, for its help. */
  name: string;
  stored: Secret;
  sent: Secret;
  onChange: (key: Secret, action: string) => void;
};

function KeyField({ name, stored, sent, onChange }: KeyProps) {
  const { t } = useTranslation();
  const field = useRef<HTMLInputElement>(null);

  function remove() {
    // The button goes away with the key, and would take the focus with it.
    field.current?.focus();
    onChange({ kind: "none" }, "noKey");
  }

  return (
    <>
      <SecretField
        ref={field}
        label={t("integration.key")}
        help={t(`integration.keyHelp.${stateOf(stored, sent)}`, { name })}
        type="password"
        stored={stored}
        sent={sent}
        onChange={(key) => onChange(key, "integrationKey")}
      />
      {(stored.kind === "stored" || stored.kind === "missing") && (
        <Button className="self-start" onClick={remove}>
          {t(sent.kind === "stored" ? "integration.removeKey" : "integration.noKey")}
        </Button>
      )}
    </>
  );
}

type Credentials = ServiceIntegration["credentials"];

type LoginProps = {
  login: SessionLogin;
  stored: Credentials;
  sent: Credentials;
  onChange: (credentials: Credentials, action: string) => void;
};

/** What a login with a session asks for. Each part is stored, or typed again, by itself. */
function LoginFields({ login, stored, sent, onChange }: LoginProps) {
  const { t } = useTranslation();
  const isAny = (credentials: Credentials, kinds: Secret["kind"][]) =>
    Object.values(credentials).some(({ kind }) => kinds.includes(kind));
  const firstField = useRef<HTMLInputElement>(null);

  function remove() {
    // The button goes away with the login, and would take the focus with it.
    firstField.current?.focus();
    onChange({}, "noLogin");
  }

  return (
    <>
      {sessionLogins[login].map((name, index) => {
        const secret = stored[name] ?? { kind: "none" };
        const sentSecret = sent[name] ?? { kind: "none" };
        const state = stateOf(secret, sentSecret);
        return (
          <SecretField
            key={name}
            ref={index === 0 ? firstField : undefined}
            label={t(`integration.credentials.${name}`)}
            help={
              state === "none"
                ? t(
                    name === "email"
                      ? "integration.emailHelp"
                      : `integration.passwordHelp.${login}`,
                  )
                : t(`integration.credentialHelp.${state}`)
            }
            type={name === "password" ? "password" : "text"}
            stored={secret}
            sent={sentSecret}
            onChange={(changed) => {
              const { [name]: _previous, ...others } = stored;
              onChange(
                changed.kind === "none" ? others : { ...others, [name]: changed },
                `integration ${name}`,
              );
            }}
          />
        );
      })}
      {isAny(stored, ["stored", "missing"]) && (
        <Button className="self-start" onClick={remove}>
          {t(isAny(sent, ["stored"]) ? "integration.removeLogin" : "integration.noLogin")}
        </Button>
      )}
    </>
  );
}

type TestedProps = {
  service: Service;
  /** As it is on the server, so the panel knows whether the saved report applies here. */
  saved: Service | undefined;
  /** With the key and login as the server would take them. */
  integration: ServiceIntegration;
  definition: IntegrationDefinition;
  onChange: (values: Partial<ServiceIntegration>, action: string) => void;
};

/** The test, and what is shown, each beside the value the test found for it. */
function TestedFigures({ service, saved, integration, definition, onChange }: TestedProps) {
  const { t, i18n } = useTranslation();
  const measures = useMeasures();
  const id = useId();
  const helpId = `${id}help`;
  const language: Language = i18n.language.startsWith("pt") ? "pt" : "en";
  const request = integrationTestRequestSchema.safeParse({ ...service, integration }).data;
  const savedFailure = useIntegrationFailure(service, isSavedConnection(service, saved));
  const recordTest = useRecordIntegrationTest();
  const shownDetails = useRef<HTMLDetailsElement>(null);
  const { mutate, data, variables, isPending, error } = useMutation({
    mutationFn: testIntegration,
    onSuccess: (testResult, tested) => {
      if (isSavedConnection(tested, saved)) recordTest(tested, testResult);
      if (testResult.isSuccessful && shownDetails.current) shownDetails.current.open = true;
    },
  });
  // What was found is about what was tested, not about what was typed since.
  const isAboutThis = JSON.stringify(variables) === JSON.stringify(request);
  const result: IntegrationTest | undefined = isAboutThis ? data : undefined;
  const found = result?.isSuccessful ? result : undefined;
  const testError = isAboutThis ? error : null;
  const failure = result
    ? result.isSuccessful
      ? null
      : result.reason
    : isPending || testError
      ? null
      : savedFailure;
  const { hiddenFigures, hidesList } = integration;
  const isCustomized = hiddenFigures.length > 0 || hidesList;
  const summary = figuresSummaryChip(integration, definition, t);

  useEffect(() => {
    if (found && shownDetails.current) shownDetails.current.open = true;
  }, [found]);

  return (
    <>
      <Button
        className="self-start"
        disabled={!request}
        isBusy={isPending}
        aria-describedby={request ? undefined : helpId}
        onClick={() => request && mutate(request)}
      >
        {t(isPending ? "integration.testing" : "integration.test")}
      </Button>
      {!request && <HelpText id={helpId}>{t("integration.testHelp")}</HelpText>}
      {found && <p role="status">{t("integration.answered")}</p>}
      {failure && (
        <ErrorText>
          {definition.key.kind === "session" &&
          (failure === "missing-key" || failure === "wrong-key")
            ? t(`integration.loginFailures.${failure}`)
            : t(`integration.failures.${failure}`)}
        </ErrorText>
      )}
      <ErrorMessage error={testError} />
      <Disclosure
        ref={shownDetails}
        label={`${t("integration.shown")} (${summary})`}
        mark={isCustomized ? t("server.customized") : undefined}
      >
        <fieldset className="varanda-field varanda-integration-choices">
          <legend className="sr-only">{t("integration.shown")}</legend>
          {definition.figures.map((figure) => {
            const value = found?.figures.find(({ id }) => id === figure.id);
            const valueId = `${id}${figure.id}`;
            return (
              <div key={figure.id} className="flex items-center justify-between gap-3">
                <CheckboxField
                  label={textIn(figure.description, language)}
                  checked={!hiddenFigures.includes(figure.id)}
                  aria-describedby={value && valueId}
                  onChange={({ target }) =>
                    onChange(
                      {
                        // In the order of the definition, so the same choice is saved the same way.
                        hiddenFigures: definition.figures
                          .map((other) => other.id)
                          .filter((other) =>
                            other === figure.id ? !target.checked : hiddenFigures.includes(other),
                          ),
                      },
                      `integration figure ${figure.id}`,
                    )
                  }
                />
                {value && <span id={valueId}>{measures.figure(value)}</span>}
              </div>
            );
          })}
          {definition.list && (
            <CheckboxField
              label={t("integration.list")}
              checked={!hidesList}
              onChange={({ target }) =>
                onChange({ hidesList: !target.checked }, "integration list")
              }
            />
          )}
          {found?.list && <IntegrationRows {...found.list} size="large" figures={0} />}
        </fieldset>
      </Disclosure>
    </>
  );
}

function figuresSummaryChip(
  integration: ServiceIntegration,
  definition: IntegrationDefinition,
  t: ReturnType<typeof useTranslation>["t"],
): string {
  const shownCount = definition.figures.filter(
    ({ id }) => !integration.hiddenFigures.includes(id),
  ).length;
  const showsList = Boolean(definition.list) && !integration.hidesList;
  if (shownCount === 0 && !showsList) return t("integration.summaryAllHidden");
  if (shownCount === 0 && showsList) return t("integration.summaryListOnly");
  if (showsList) return t("integration.summaryWithList", { count: shownCount });
  return t("integration.summaryFigures", { count: shownCount });
}
