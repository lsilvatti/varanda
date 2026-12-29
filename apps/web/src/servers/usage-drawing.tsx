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
  const isEmpty = values.length === 0;
  return (
    <dd aria-hidden={isEmpty || undefined} className="varanda-history">
      {!isEmpty && (
        <span className="sr-only">
          {t("server.historySummary", {
            lowest: measures.percent(Math.min(...values)),
            highest: measures.percent(Math.max(...values)),
            minutes: historyInMinutes,
          })}
        </span>
      )}
      {columns.map(({ startsAt, usedPercent }) => (
        <div
          key={startsAt}
          aria-hidden="true"
          title={
            usedPercent === null
              ? undefined
              : `${measures.time(startsAt)}: ${measures.percent(usedPercent)}`
          }
        >
          {usedPercent !== null && <div style={{ height: `${Math.min(100, usedPercent)}%` }} />}
        </div>
      ))}
    </dd>
  );
}
