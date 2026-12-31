import { type IntegrationFile, type Language, textIn } from "@varanda/contract";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Actions, Button, Dialog, Disclosure, HelpText, Title } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { importedIntegrationName } from "./integration-file.ts";

type Props = {
  file: IntegrationFile;
  /** Names already used by ready-made and custom Integrations, to preview collision renaming. */
  existingNames: readonly string[];
  isImporting?: boolean;
  error?: Error | null;
  onAccept: (file: IntegrationFile) => void;
  onClose: () => void;
};

/**
 * Mandatory security review shown before an Integration File is saved. Keeps every route path and
 * the GET-action warning in plain sight; raw JMESPath expressions live in a Disclosure.
 */
export function IntegrationImportDialog({
  file,
  existingNames,
  isImporting = false,
  error = null,
  onAccept,
  onClose,
}: Props) {
  const { t, i18n } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const language: Language = i18n.resolvedLanguage === "pt" ? "pt" : "en";
  const savedName = importedIntegrationName(file.name, existingNames);
  const isRenamed = savedName !== file.name;

  const keySummary = () => {
    switch (file.key.kind) {
      case "none":
        return t("integrations.details.keyNone");
      case "header":
        return t("integrations.details.keyHeader", {
          name: file.key.name,
          pattern: file.key.pattern,
        });
      case "query":
        return t("integrations.details.keyQuery", { name: file.key.name });
    }
  };

  const listParts = file.list
    ? (["title", "detail", "progress"] as const)
        .filter((part) => file.list?.[part] !== undefined)
        .map((part) => t(`integrations.details.${part}`).toLowerCase())
    : [];

  return (
    <Dialog
      ref={dialog}
      size="large"
      title={t("integrations.importReview.title")}
      onClose={() => {
        if (!isImporting) onClose();
      }}
      onDismiss={(element) => {
        if (!isImporting) element.close();
      }}
      footer={
        <>
          <ErrorMessage error={error} />
          <Actions>
            <Button disabled={isImporting} onClick={() => dialog.current?.close()}>
              {t("actions.cancel")}
            </Button>
            <Button variant="primary" isBusy={isImporting} onClick={() => onAccept(file)}>
              {isImporting
                ? t("integrations.importReview.importing")
                : t("integrations.importReview.accept")}
            </Button>
          </Actions>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="varanda-import-summary">
          <p className="break-words font-medium">{file.name}</p>
          {isRenamed && (
            <p className="break-words">
              {t("integrations.importReview.renamedTo", { name: savedName })}
            </p>
          )}
          <p>{t("integrations.importReview.originNote")}</p>
        </div>

        <div className="varanda-import-warnings">
          <p>{t("integrations.importReview.getWarning")}</p>
        </div>

        <section className="flex flex-col gap-1">
          <Title as="h4" size="small">
            {t("integrations.details.key")}
          </Title>
          <p className="break-words text-sm">{keySummary()}</p>
        </section>

        <section className="flex flex-col gap-2">
          <Title as="h4" size="small">
            {t("integrations.details.extraFields")}
          </Title>
          {file.extraFields.length === 0 ? (
            <p className="text-muted text-sm">{t("integrations.details.none")}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-sm">
              {file.extraFields.map((field) => (
                <li key={field.name} className="break-words">
                  <span className="font-medium">{textIn(field.label, language)}</span>{" "}
                  <code className="break-all text-muted">{`{${field.name}}`}</code>
                  {field.help && <HelpText>{textIn(field.help, language)}</HelpText>}
                  {field.default && (
                    <HelpText>
                      {t("integrations.details.default", { value: field.default })}
                    </HelpText>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <Title as="h4" size="small">
            {t("integrations.details.routes")}
          </Title>
          <ul className="flex flex-col gap-1.5 text-sm">
            {file.routes.map((route) => (
              <li key={route.name} className="break-words">
                <span className="font-medium">GET</span>{" "}
                <span className="font-medium">{route.name}</span>{" "}
                <code className="break-all text-muted">{route.path}</code>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <Title as="h4" size="small">
            {t("integrations.details.figures")}
          </Title>
          {file.figures.length === 0 ? (
            <p className="text-muted text-sm">{t("integrations.details.none")}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-sm">
              {file.figures.map((figure) => (
                <li key={figure.id} className="break-words">
                  <span className="font-medium">{textIn(figure.description, language)}</span>{" "}
                  <span className="text-muted">({t(`integrations.units.${figure.unit}`)})</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-1">
          <Title as="h4" size="small">
            {t("integrations.details.list")}
          </Title>
          {file.list ? (
            <>
              <p className="text-sm">{t("integrations.importReview.includesList")}</p>
              <HelpText>{t("integrations.importReview.listParts", { parts: listParts })}</HelpText>
            </>
          ) : (
            <p className="text-muted text-sm">{t("integrations.importReview.noList")}</p>
          )}
        </section>

        <Disclosure label={t("integrations.importReview.expressions")}>
          {file.figures.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Title as="h4" size="small">
                {t("integrations.details.figures")}
              </Title>
              <ul className="flex flex-col gap-1.5 text-sm">
                {file.figures.map((figure) => (
                  <li key={figure.id} className="break-words">
                    <span className="font-medium">{textIn(figure.description, language)}</span>{" "}
                    <code className="break-all text-muted">{figure.expression}</code>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {file.list && (
            <div className="flex flex-col gap-1.5">
              <Title as="h4" size="small">
                {t("integrations.details.list")}
              </Title>
              {(["rows", "title", "detail", "progress"] as const).map(
                (part) =>
                  file.list?.[part] && (
                    <p key={part} className="break-words text-sm">
                      <span className="font-medium">{t(`integrations.details.${part}`)}:</span>{" "}
                      <code className="break-all text-muted">{file.list[part]}</code>
                    </p>
                  ),
              )}
            </div>
          )}
        </Disclosure>
      </div>
    </Dialog>
  );
}
