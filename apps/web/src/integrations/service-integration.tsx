import { type Language, maximumIntegrationFigures, type Service, textIn } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { LoadingText } from "../components/index.ts";
import { formatFigureValue } from "./format-figure.ts";
import { IntegrationRows } from "./integration-rows.tsx";
import { useIntegrationReport } from "./use-integration-report.ts";

type Props = {
  service: Service;
  /** False while what reaches the Service is not saved, so there is nothing to ask. */
  isSaved?: boolean;
};

/**
 * Figures and optional progress list of a Service's Integration. Rendered only on Banners, never
 * inside the Service link, and with silent background refreshes.
 */
export function ServiceIntegration({ service, isSaved = true }: Props) {
  const { t, i18n } = useTranslation();
  const result = useIntegrationReport(service, isSaved);

  if (!isSaved) {
    return (
      <div className="varanda-service-integration">
        <p className="varanda-service-note">{t("integration.afterSaving")}</p>
      </div>
    );
  }

  if (result.state === "idle" || result.state === "unavailable") return null;
  if (result.state === "loading") {
    return (
      <div className="varanda-service-integration">
        <LoadingText className="varanda-service-note">{t("integration.waiting")}</LoadingText>
      </div>
    );
  }

  const language = i18n.language;
  const baseLanguage: Language = language.startsWith("pt") ? "pt" : "en";
  // By what the Service hides now, which the editor may have changed since the answer.
  const { hiddenFigures = [], hidesList = false } = service.integration ?? {};
  const figures = result.report.figures
    .filter(({ id }) => !hiddenFigures.includes(id))
    .slice(0, maximumIntegrationFigures);
  const list = hidesList ? null : result.report.list;

  if (figures.length === 0 && !list?.rows.length) return null;

  return (
    <div className="varanda-service-integration">
      {figures.length > 0 && (
        <dl className="varanda-service-figures">
          {figures.map((figure) => (
            <div key={figure.id} className="varanda-service-figure">
              <dt className="varanda-service-figure-name">
                {textIn(figure.description, baseLanguage)}
              </dt>
              <dd className="varanda-service-figure-value">
                {formatFigureValue(figure, language)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {list && <IntegrationRows {...list} />}
    </div>
  );
}
