import { historyInMinutes, type UsageMoment } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { useMeasures } from "../use-measures.ts";
import type { Figure } from "./figure-list.ts";
import { historyColumns } from "./history-columns.ts";

type Props = { figure: Figure; history: UsageMoment[] };

/** The share in use, or the speed, drawn. The number is always beside it, so only the History has more to say. */
export function UsageDrawing({ figure: { usedPercent, valueAt, shownAs, kind }, history }: Props) {
  const drawn = Math.min(100, usedPercent ?? 0);
  if (shownAs === "number") return null;
  if (shownAs === "ring") {
    return (
      <dd aria-hidden="true" className="varanda-ring">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="16" />
          <circle cx="18" cy="18" r="16" pathLength="100" strokeDasharray={`${drawn} 100`} />
        </svg>
      </dd>
    );
  }
  if (shownAs === "history" && valueAt) {
    return <History history={history} valueAt={valueAt} isSpeed={kind === "adapter"} />;
  }
  return (
    <dd aria-hidden="true" className="varanda-meter">
      <div style={{ width: `${drawn}%` }} />
    </dd>
  );
}

type HistoryProps = {
  history: UsageMoment[];
  valueAt: NonNullable<Figure["valueAt"]>;
  isSpeed: boolean;
};

function History({ history, valueAt, isSpeed }: HistoryProps) {
  const { t } = useTranslation();
  const measures = useMeasures();
  const columns = historyColumns(history, valueAt);
  const values = columns.map(({ value }) => value).filter((value) => value !== null);
  const write = isSpeed ? measures.speed : measures.percent;
  // A speed has no limit to be compared with, so its highest column fills the chart.
  const full = (isSpeed && Math.max(...values)) || 100;
  const isCollecting = values.length === 0;
  const range = isCollecting
    ? null
    : {
        lowest: write(Math.min(...values)),
        highest: write(Math.max(...values)),
        minutes: historyInMinutes,
      };
  return (
    <>
      <dd aria-hidden={!isCollecting || undefined} className="varanda-history">
        {isCollecting ? (
          <span>{t("server.historyCollecting", { minutes: historyInMinutes })}</span>
        ) : (
          columns.map(({ startsAt, value }) => (
            <div
              key={startsAt}
              title={value === null ? undefined : `${measures.time(startsAt)}: ${write(value)}`}
            >
              {value !== null && (
                <div style={{ height: `${Math.min(100, (value / full) * 100)}%` }} />
              )}
            </div>
          ))
        )}
      </dd>
      {/* Kept while collecting, so that nothing moves when the first figures arrive. */}
      <dd className="varanda-history-summary">
        {range && (
          <>
            <span aria-hidden="true">{t("server.historyCaption", range)}</span>
            <span className="sr-only">{t("server.historySummary", range)}</span>
          </>
        )}
      </dd>
    </>
  );
}
