import {
  type Language,
  type LocalizedText,
  maximumExtraFields,
  maximumRoutes,
  textIn,
} from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { ChoiceField, InputField } from "../components/index.ts";
import { asCode, CheckedInput } from "./checked-text.tsx";
import { type DefinitionDraft, newExtraField, newRoute } from "./definition-draft.ts";
import { DefinitionRows } from "./definition-rows.tsx";

export type DefinitionFieldsProps = {
  draft: DefinitionDraft;
  /** Changes with the same action in a row are undone together. */
  onChange: (values: Partial<DefinitionDraft>, action?: string) => void;
  /** What is wrong with a field, by its place in the definition, in words. */
  problemAt: (place: string) => string | undefined;
};

/** Changes one row, and only when there is something to change. */
export const withRow = <Row,>(rows: Row[], changed: Row, values: Partial<Row>) =>
  rows.map((row) => (row === changed ? { ...row, ...values } : row));

/** The Administrator writes one text for everyone. A translated one stays so until it is changed. */
export function useWritten() {
  const { i18n } = useTranslation();
  const language: Language = i18n.language.startsWith("pt") ? "pt" : "en";
  return (text: LocalizedText) => textIn(text, language);
}

/** What the Integration is called, and what it asks of a Service. */
export function ConnectionFields({ draft, onChange, problemAt }: DefinitionFieldsProps) {
  const { t } = useTranslation();
  const written = useWritten();
  const { name, key, routes, extraFields } = draft;
  const changeKey = (values: Partial<typeof key>, action?: string) =>
    onChange({ key: { ...key, ...values } }, action);

  return (
    <>
      <CheckedInput
        label={t("integrations.editor.name")}
        value={name}
        onChange={({ target }) => onChange({ name: target.value }, "name")}
        problem={problemAt("name")}
        maxLength={100}
        required
      />
      <ChoiceField
        label={t("integrations.editor.key")}
        help={t("integrations.editor.keyHelp")}
        options={(["header", "query", "none"] as const).map((value) => ({
          value,
          label: t(`integrations.editor.keyKinds.${value}`),
        }))}
        value={key.kind}
        onChange={(kind) => changeKey({ kind })}
      />
      {key.kind === "header" && (
        <>
          <CheckedInput
            {...asCode}
            label={t("integrations.editor.headerName")}
            value={key.headerName}
            onChange={({ target }) => changeKey({ headerName: target.value }, "header name")}
            problem={problemAt("key.name")}
            maxLength={100}
            required
          />
          <CheckedInput
            {...asCode}
            label={t("integrations.editor.pattern")}
            help={t("integrations.editor.patternHelp")}
            value={key.pattern}
            onChange={({ target }) => changeKey({ pattern: target.value }, "pattern")}
            problem={problemAt("key.pattern")}
            maxLength={200}
            required
          />
        </>
      )}
      {key.kind === "query" && (
        <CheckedInput
          {...asCode}
          label={t("integrations.editor.parameterName")}
          value={key.parameterName}
          onChange={({ target }) => changeKey({ parameterName: target.value }, "parameter name")}
          problem={problemAt("key.name")}
          placeholder="apikey"
          maxLength={100}
          required
        />
      )}
      <DefinitionRows
        title={t("integrations.details.routes")}
        help={t("integrations.editor.routesHelp")}
        rows={routes}
        keyOf={({ key }) => key}
        nameOf={(_route, index) => t("integrations.editor.route", { number: index + 1 })}
        minimum={1}
        maximum={maximumRoutes}
        addLabel={t("integrations.editor.addRoute")}
        onAdd={() => onChange({ routes: [...routes, newRoute(routes)] })}
        onRemove={(route) => onChange({ routes: routes.filter((other) => other !== route) })}
      >
        {(route, index) => (
          <>
            <CheckedInput
              {...asCode}
              label={t("integrations.editor.routeName")}
              value={route.name}
              onChange={({ target }) =>
                onChange(
                  { routes: withRow(routes, route, { name: target.value }) },
                  `route name ${route.key}`,
                )
              }
              problem={problemAt(`routes.${index}.name`)}
              maxLength={40}
              required
            />
            <CheckedInput
              {...asCode}
              label={t("integrations.editor.path")}
              value={route.path}
              onChange={({ target }) =>
                onChange(
                  { routes: withRow(routes, route, { path: target.value }) },
                  `path ${route.key}`,
                )
              }
              problem={problemAt(`routes.${index}.path`)}
              placeholder="/api/status"
              maxLength={500}
              required
            />
          </>
        )}
      </DefinitionRows>
      <DefinitionRows
        title={t("integrations.details.extraFields")}
        help={t("integrations.editor.extraFieldsHelp")}
        rows={extraFields}
        keyOf={({ key }) => key}
        nameOf={(_field, index) => t("integrations.editor.extraField", { number: index + 1 })}
        maximum={maximumExtraFields}
        addLabel={t("integrations.editor.addExtraField")}
        onAdd={() => onChange({ extraFields: [...extraFields, newExtraField()] })}
        onRemove={(field) =>
          onChange({ extraFields: extraFields.filter((other) => other !== field) })
        }
      >
        {(field, index) => {
          const change = (values: Partial<typeof field>, action: string) =>
            onChange(
              { extraFields: withRow(extraFields, field, values) },
              `field ${action} ${field.key}`,
            );
          return (
            <>
              <CheckedInput
                {...asCode}
                label={t("integrations.editor.fieldName")}
                help={t("integrations.editor.fieldNameHelp", {
                  placeholder: `{${field.name || "server"}}`,
                })}
                value={field.name}
                onChange={({ target }) => change({ name: target.value }, "name")}
                problem={problemAt(`extraFields.${index}.name`)}
                maxLength={40}
                required
              />
              <CheckedInput
                label={t("integrations.editor.fieldLabel")}
                value={written(field.label)}
                onChange={({ target }) => change({ label: target.value }, "label")}
                problem={problemAt(`extraFields.${index}.label`)}
                maxLength={100}
                required
              />
              <InputField
                label={t("fields.optional", { label: t("integrations.editor.fieldHelp") })}
                value={written(field.help)}
                onChange={({ target }) => change({ help: target.value }, "help")}
                maxLength={500}
              />
              <InputField
                {...asCode}
                label={t("fields.optional", { label: t("integrations.editor.fieldDefault") })}
                value={field.default}
                onChange={({ target }) => change({ default: target.value }, "default")}
                maxLength={200}
              />
            </>
          );
        }}
      </DefinitionRows>
    </>
  );
}
