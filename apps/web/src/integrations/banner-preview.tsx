import type { IntegrationPreview } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { HelpText } from "../components/index.ts";
import { useWritten } from "./connection-fields.tsx";
import type { DefinitionDraft } from "./definition-draft.ts";
import { FailureText } from "./expression-feedback.tsx";
import { formatFigureValue } from "./format-figure.ts";
import { IntegrationRows } from "./integration-rows.tsx";

type Props = {
  draft: DefinitionDraft;
  preview: IntegrationPreview;
};

/**
 * Live Banner preview using the real Service Banner classes, so the Administrator sees the exact
 * figures, progress rows and "+ N more" before saving.
 */
export function BannerPreview({ draft, preview }: Props) {
  const { t, i18n } = useTranslation();
  const written = useWritten();
  const { figures, figureFailures, list, listFailure, failure } = preview;

  if (failure) return <FailureText reason={failure} />;

  const serviceName = draft.name.trim() || t("integrations.editor.preview.serviceName");
  const initial = [...serviceName][0] ?? "V";

  // Follow the draft's current order and descriptions immediately, even before a re-evaluation.
  const evaluatedById = new Map(figures.map((figure) => [figure.id, figure]));
  const orderedFigures = draft.figures.flatMap((figure, index) => {
    const evaluated = evaluatedById.get(figure.id);
    if (!evaluated) return [];
    const label =
      written(figure.description).trim() ||
      written(evaluated.description).trim() ||
      t("integrations.editor.figure", { number: index + 1 });
    return [{ ...evaluated, label }];
  });
  const shownFigures =
    orderedFigures.length > 0
      ? orderedFigures
      : figures.map((figure) => ({ ...figure, label: written(figure.description) }));

  const hasContent = shownFigures.length > 0 || Boolean(list && list.rows.length > 0);
  const failedFigures = shownFigures.flatMap((figure) => {
    const reason = figureFailures[figure.id];
    return reason ? [{ id: figure.id, label: figure.label, reason }] : [];
  });

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p role="status">{t("integrations.editor.preview.title")}</p>
      <div className="varanda-integration-reading">
        <div
          data-shown-as="banner"
          data-status="online"
          className="varanda-service varanda-surface"
        >
          <span data-has-background className="varanda-service-icon" aria-hidden="true">
            {initial}
          </span>
          <div className="min-w-0 max-w-full">
            <p className="varanda-service-name">{serviceName}</p>
            <p className="varanda-service-status">{t("status.online")}</p>
          </div>
          {hasContent && (
            <div className="varanda-service-integration">
              {shownFigures.length > 0 && (
                <dl className="varanda-service-figures">
                  {shownFigures.map((figure) => (
                    <div key={figure.id} className="varanda-service-figure">
                      <dt className="varanda-service-figure-name">{figure.label}</dt>
                      <dd className="varanda-service-figure-value">
                        {formatFigureValue(figure, i18n.language)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {list && <IntegrationRows {...list} />}
            </div>
          )}
        </div>
      </div>
      {shownFigures.length === 0 && !list && !listFailure && (
        <HelpText>{t("integrations.editor.test.nothingRead")}</HelpText>
      )}
      {list?.rows.length === 0 && <HelpText>{t("integrations.editor.test.emptyList")}</HelpText>}
      {failedFigures.map(({ id, label, reason }) => (
        <div key={id} className="flex min-w-0 flex-col gap-0.5 text-sm">
          <p className="font-medium [overflow-wrap:anywhere]">{label}</p>
          <FailureText reason={reason} />
        </div>
      ))}
      {listFailure && (
        <div className="flex min-w-0 flex-col gap-0.5 text-sm">
          <p className="font-medium">{t("integrations.details.list")}</p>
          <FailureText reason={listFailure} />
        </div>
      )}
    </div>
  );
}
