import { type IntegrationPreview, maximumListRows } from "@varanda/contract";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { CheckboxField, ChoiceField, HelpText } from "../components/index.ts";
import { asCode, CheckedTextArea } from "./checked-text.tsx";
import type { DefinitionFieldsProps } from "./connection-fields.tsx";
import { ExpressionFeedback, listFeedbackOf } from "./expression-feedback.tsx";
import { SyntaxHelp } from "./syntax-help.tsx";
import { targetProps } from "./use-answer-picker.tsx";

type Props = DefinitionFieldsProps & {
  preview?: IntegrationPreview | undefined;
};

/** The one list an Integration can have, below its figures. */
export function ListDraftFields({ draft, onChange, problemAt, preview }: Props) {
  const { t, i18n } = useTranslation();
  const helpId = useId();
  const feedbackBaseId = useId();
  const { hasList, list, routes } = draft;
  const route = routes[0]?.name || "data";
  const change = (values: Partial<typeof list>, action?: string) =>
    onChange({ list: { ...list, ...values } }, action && `list ${action}`);
  const expression = (part: "rows" | "title" | "detail" | "progress") => {
    const isRequired = part === "rows" || part === "title";
    const label = t(`integrations.details.${part}`);
    const feedback = listFeedbackOf(preview, part, list, i18n.language, t);
    const feedbackId = feedback ? `${feedbackBaseId}-${part}` : undefined;
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <CheckedTextArea
          {...asCode}
          {...targetProps({ part })}
          label={isRequired ? label : t("fields.optional", { label })}
          help={t(`integrations.editor.listHelp.${part}`, { route })}
          aria-describedby={feedbackId}
          value={list[part]}
          onChange={({ target }) => change({ [part]: target.value }, part)}
          problem={problemAt(`list.${part}`)}
          maxLength={1000}
          required={isRequired}
        />
        <ExpressionFeedback id={feedbackId} feedback={feedback} />
      </div>
    );
  };

  return (
    <>
      <div>
        <CheckboxField
          label={t("integrations.editor.hasList")}
          aria-describedby={helpId}
          checked={hasList}
          onChange={({ target }) => onChange({ hasList: target.checked })}
        />
        <HelpText id={helpId}>
          {t("integrations.editor.hasListHelp", { maximum: maximumListRows })}
        </HelpText>
      </div>
      {hasList && (
        <>
          {expression("rows")}
          {expression("title")}
          {expression("detail")}
          {expression("progress")}
          {list.progress.trim() && (
            <ChoiceField
              label={t("integrations.editor.progressScale")}
              options={(["fraction", "percentage"] as const).map((value) => ({
                value,
                label: t(`integrations.editor.progressScales.${value}`),
              }))}
              value={list.progressScale}
              onChange={(progressScale) => change({ progressScale })}
            />
          )}
          <SyntaxHelp routes={routes} />
        </>
      )}
    </>
  );
}
