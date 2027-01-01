import {
  type Language,
  maximumIntegrationFigures,
  type Service,
  type ServiceSize,
  textIn,
} from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { LoadingText } from "../components/index.ts";
import { useMeasures } from "../use-measures.ts";
import { IntegrationRows } from "./integration-rows.tsx";
import { useIntegrationReport } from "./use-integration-report.ts";

type Props = {
  service: Service;
  size: ServiceSize;
  isOffline: boolean;
  /** False while what reaches the Service is not saved, so there is nothing to ask. */
  isSaved?: boolean;
};

/**
 * Figures and optional progress list of a Service's Integration. Rendered only on Banners larger than
 * Small, never inside the Service link, and with silent background refreshes.
 */
export function ServiceIntegration({ service, size, isOffline, isSaved = true }: Props) {
  const { t, i18n } = useTranslation();
  const measures = useMeasures();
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

  // Only these leave room for the list, so its absence has to be explained.
  const isForList = size === "large" || size === "wide";
  const isNothingCurrent = !list && figures.every(({ value }) => value === null);

  if (isOffline && isNothingCurrent) {
    return (
      <div className="varanda-service-integration">
        <p className="varanda-service-note">
          {t(isForList ? "integration.offlineFiguresAndList" : "integration.offlineFigures")}
        </p>
      </div>
    );
  }
  if (figures.length === 0 && !list?.rows.length && !isForList) return null;

  return (
    <div className="varanda-service-integration">
      {figures.length > 0 && (
        <dl className="varanda-service-figures">
          {figures.map((figure) => (
            <div key={figure.id} className="varanda-service-figure">
              <dt className="varanda-service-figure-name">
                {textIn(figure.description, baseLanguage)}
              </dt>
              <dd className="varanda-service-figure-value">{measures.figure(figure)}</dd>
            </div>
          ))}
        </dl>
      )}
      {list && <IntegrationRows {...list} size={size} figures={figures.length} />}
      {isForList && !list?.rows.length && (
        <p className="varanda-service-list-part varanda-service-note">
          {t(list ? "integration.emptyList" : "integration.listUnavailable")}
        </p>
      )}
    </div>
  );
}
