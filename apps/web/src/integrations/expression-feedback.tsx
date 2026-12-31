import type { IntegrationFailure, IntegrationPreview } from "@varanda/contract";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { ErrorText } from "../components/index.ts";
import type { DefinitionDraft } from "./definition-draft.ts";
import { formatFigureValue, formatProgressPercent } from "./format-figure.ts";

/** Said to whoever writes the Integration, and not to whoever only uses it. */
const failuresOfWriting = [
  "unreachable",
  "route-refused",
  "not-json",
  "answer-changed",
  "invalid-expression",
] as const;

/** Plain-language explanation of an evaluation or connection failure in the editor. */
export function failureMessage(reason: IntegrationFailure, t: TFunction): string {
  const ofWriting = failuresOfWriting.find((failure) => failure === reason);
  return ofWriting
    ? t(`integrations.editor.test.failures.${ofWriting}`)
    : t(`integration.failures.${reason}`);
}

export function FailureText({ reason }: { reason: IntegrationFailure }) {
  const { t } = useTranslation();
  return <ErrorText>{failureMessage(reason, t)}</ErrorText>;
}

export type FieldFeedback =
  { value: string; error?: undefined } | { value?: undefined; error: IntegrationFailure };

/** Live evaluation feedback for one figure's expression, formatted for the active locale. */
export function figureFeedbackOf(
  preview: IntegrationPreview | undefined,
  figureId: string,
  language: string,
): FieldFeedback | undefined {
  if (!preview || preview.failure) return undefined;
  const error = preview.figureFailures[figureId];
  if (error) return { error };
  const figure = preview.figures.find((item) => item.id === figureId);
  if (!figure) return undefined;
  return { value: formatFigureValue(figure, language) };
}

/** Live evaluation feedback for one list expression field, using the evaluated rows. */
export function listFeedbackOf(
  preview: IntegrationPreview | undefined,
  part: "rows" | "title" | "detail" | "progress",
  list: DefinitionDraft["list"],
  language: string,
  t: TFunction,
): FieldFeedback | undefined {
  if (!preview || preview.failure) return undefined;
  if (!list.rows.trim() || !list.title.trim()) return undefined;
  if (preview.listFailure) return part === "rows" ? { error: preview.listFailure } : undefined;
  if (!preview.list) return undefined;
  const { rows, remainingCount } = preview.list;
  if (part === "rows") {
    const count = rows.length + remainingCount;
    return {
      value:
        count === 0
          ? t("integrations.editor.test.emptyList")
          : t("integrations.editor.picker.items", { count }),
    };
  }
  const first = rows[0];
  if (!first) return undefined;
  if (part === "title") return { value: first.title };
  if (part === "detail") return list.detail.trim() ? { value: first.detail ?? "–" } : undefined;
  if (!list.progress.trim()) return undefined;
  return {
    value:
      first.progressPercent === null ? "–" : formatProgressPercent(first.progressPercent, language),
  };
}

type FeedbackProps = {
  id?: string | undefined;
  feedback: FieldFeedback | undefined;
};

/** Shows the live formatted value or plain-language error beside an expression field. */
export function ExpressionFeedback({ id, feedback }: FeedbackProps) {
  const { t } = useTranslation();
  if (!feedback) return null;
  if (feedback.error) {
    return (
      <ErrorText id={id} className="varanda-expression-feedback" data-state="error">
        {failureMessage(feedback.error, t)}
      </ErrorText>
    );
  }
  return (
    <p id={id} className="varanda-expression-feedback" data-state="value">
      <span className="text-muted">{t("integrations.editor.result")}:</span>{" "}
      <span className="font-medium tabular-nums">{feedback.value}</span>
    </p>
  );
}
