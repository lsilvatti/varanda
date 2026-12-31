import { type Integration, type Language, textIn } from "@varanda/contract";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Actions, Button, Dialog, HelpText, Title } from "../components/index.ts";

type Props = {
  integration: Integration;
  isDuplicating?: boolean;
  onDuplicate: (integration: Integration) => void;
  onClose: () => void;
};

/** Read-only view of an Integration's routes, key placement, figures and optional list. */
export function IntegrationViewDialog({
  integration,
  isDuplicating = false,
  onDuplicate,
  onClose,
}: Props) {
  const { t, i18n } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const language: Language = i18n.resolvedLanguage === "pt" ? "pt" : "en";
  const { definition, testedVersion } = integration;
  const origin = t(`integrations.origins.${definition.origin}`);

  const keySummary = () => {
    switch (definition.key.kind) {
      case "none":
        return t("integrations.details.keyNone");
      case "header":
        return t("integrations.details.keyHeader", {
          name: definition.key.name,
          pattern: definition.key.pattern,
        });
      case "query":
        return t("integrations.details.keyQuery", { name: definition.key.name });
      case "session":
        return t("integrations.details.keySession");
    }
  };

  return (
    <Dialog
      ref={dialog}
      size="large"
      title={definition.name}
      onClose={onClose}
      footer={
        <Actions>
          <Button disabled={isDuplicating} onClick={() => onDuplicate(integration)}>
            {t("integrations.duplicate")}
          </Button>
          <Button variant="primary" onClick={() => dialog.current?.close()}>
            {t("actions.close")}
          </Button>
        </Actions>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <p className="text-muted text-sm">
            {testedVersion ? `${origin} · ${testedVersion}` : origin}
          </p>
          {definition.origin === "builtin" && <HelpText>{t("integrations.readOnlyHelp")}</HelpText>}
        </div>

        <section className="flex flex-col gap-1">
          <Title as="h4" size="small">
            {t("integrations.details.key")}
          </Title>
          <p className="break-words text-sm">{keySummary()}</p>
        </section>

        {definition.extraFields.length > 0 && (
          <section className="flex flex-col gap-2">
            <Title as="h4" size="small">
              {t("integrations.details.extraFields")}
            </Title>
            <ul className="flex flex-col gap-1.5 text-sm">
              {definition.extraFields.map((field) => (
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
          </section>
        )}

        <section className="flex flex-col gap-2">
          <Title as="h4" size="small">
            {t("integrations.details.routes")}
          </Title>
          <ul className="flex flex-col gap-1.5 text-sm">
            {definition.routes.map((route) => (
              <li key={route.name} className="break-words">
                <span className="font-medium">{route.name}</span>{" "}
                <code className="break-all text-muted">{route.path}</code>
              </li>
            ))}
          </ul>
        </section>

        {definition.figures.length > 0 && (
          <section className="flex flex-col gap-2">
            <Title as="h4" size="small">
              {t("integrations.details.figures")}
            </Title>
            <ul className="flex flex-col gap-1.5 text-sm">
              {definition.figures.map((figure) => (
                <li key={figure.id} className="break-words">
                  <span className="font-medium">{textIn(figure.description, language)}</span>{" "}
                  <span className="text-muted">({t(`integrations.units.${figure.unit}`)})</span>{" "}
                  <code className="break-all text-muted">{figure.expression}</code>
                </li>
              ))}
            </ul>
          </section>
        )}

        {definition.list && (
          <section className="flex flex-col gap-1.5">
            <Title as="h4" size="small">
              {t("integrations.details.list")}
            </Title>
            {(["rows", "title", "detail", "progress"] as const).map(
              (part) =>
                definition.list?.[part] && (
                  <p key={part} className="break-words text-sm">
                    <span className="font-medium">{t(`integrations.details.${part}`)}:</span>{" "}
                    <code className="break-all text-muted">{definition.list[part]}</code>
                  </p>
                ),
            )}
          </section>
        )}
      </div>
    </Dialog>
  );
}
