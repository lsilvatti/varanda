import { historyInMinutes, type Server, type UsageMoment } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { useMeasures } from "../use-measures.ts";
import type { Figure } from "./figure-list.ts";
import { historyColumns } from "./history-columns.ts";

type Props = { figure: Figure; shownAs: Server["figuresShownAs"]; history: UsageMoment[] };

/** The share in use, drawn. The number is always beside it, so only the History has more to say. */
export function UsageDrawing({ figure: { usedPercent, usedAt }, shownAs, history }: Props) {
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
  if (shownAs === "history" && usedAt) return <History history={history} usedAt={usedAt} />;
  return (
    <dd aria-hidden="true" className="varanda-meter">
      <div style={{ width: `${drawn}%` }} />
    </dd>
  );
}

type HistoryProps = { history: UsageMoment[]; usedAt: NonNullable<Figure["usedAt"]> };

function History({ history, usedAt }: HistoryProps) {
  const { t } = useTranslation();
  const measures = useMeasures();
  const columns = historyColumns(history, usedAt);
  const values = columns.map(({ usedPercent }) => usedPercent).filter((value) => value !== null);
  const isCollecting = values.length === 0;
  const range = isCollecting
    ? null
    : {
        lowest: measures.percent(Math.min(...values)),
        highest: measures.percent(Math.max(...values)),
        minutes: historyInMinutes,
      };
  return (
    <>
      <dd aria-hidden={!isCollecting || undefined} className="varanda-history">
        {isCollecting ? (
          <span>{t("server.historyCollecting", { minutes: historyInMinutes })}</span>
        ) : (
          columns.map(({ startsAt, usedPercent }) => (
            <div
              key={startsAt}
              title={
                usedPercent === null
                  ? undefined
                  : `${measures.time(startsAt)}: ${measures.percent(usedPercent)}`
              }
            >
              {usedPercent !== null && <div style={{ height: `${Math.min(100, usedPercent)}%` }} />}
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
