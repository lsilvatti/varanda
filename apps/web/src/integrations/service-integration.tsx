import {
  type Language,
  maximumIntegrationFigures,
  maximumListRows,
  type Service,
  textIn,
} from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { LoadingText } from "../components/index.ts";
import { formatFigureValue, formatProgressPercent } from "./format-figure.ts";
import { useIntegrationReport } from "./use-integration-report.ts";

type Props = {
  service: Service;
  enabled?: boolean;
};

/**
 * Figures and optional progress list of a Service's Integration. Rendered only on Banners, never
 * inside the Service link, and with silent background refreshes.
 */
export function ServiceIntegration({ service, enabled = true }: Props) {
  const { t, i18n } = useTranslation();
  const result = useIntegrationReport(service, enabled);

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
  const figures = result.report.figures.slice(0, maximumIntegrationFigures);
  const rows = result.report.list?.rows.slice(0, maximumListRows) ?? [];
  const remainingCount = result.report.list?.remainingCount ?? 0;

  if (figures.length === 0 && rows.length === 0) return null;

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
      {rows.length > 0 && (
        <>
          <ul className="varanda-service-list">
            {withStableKeys(rows).map(({ key, row }) => {
              const progress =
                row.progressPercent === null
                  ? null
                  : Math.min(100, Math.max(0, row.progressPercent));
              const formattedProgress =
                progress === null ? null : formatProgressPercent(progress, language);
              return (
                <li key={key} className="varanda-service-list-row">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 min-w-0">
                    <span className="varanda-service-list-title">{row.title}</span>
                    {row.detail && (
                      <span className="varanda-service-list-detail">{row.detail}</span>
                    )}
                  </div>
                  {progress !== null && formattedProgress !== null && (
                    <div className="varanda-service-progress">
                      <progress
                        className="varanda-service-progress-bar"
                        value={progress}
                        max={100}
                        aria-label={row.title}
                        aria-valuetext={formattedProgress}
                      />
                      <span className="varanda-service-progress-value">{formattedProgress}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {remainingCount > 0 && (
            <p className="varanda-service-list-more">
              {t("integration.more", { count: remainingCount })}
            </p>
          )}
        </>
      )}
    </div>
  );
}

type ListRow = { title: string; detail: string | null; progressPercent: number | null };

function withStableKeys(rows: ListRow[]) {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const base = `${row.title}\0${row.detail ?? ""}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { key: count === 1 ? base : `${base}\0${count}`, row };
  });
}
