import type { Server, UsageMoment } from "@varanda/contract";
import { useMeasures } from "../use-measures.ts";
import type { Figure } from "./figure-list.ts";
import { historyColumns } from "./history-columns.ts";

type Props = { figure: Figure; shownAs: Server["figuresShownAs"]; history: UsageMoment[] };

/** The share in use, drawn. The number is always beside it, so this is only for the eyes. */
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
  const measures = useMeasures();
  return (
    <dd aria-hidden="true" className="varanda-history">
      {historyColumns(history, usedAt).map(({ startsAt, usedPercent }) => (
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
      ))}
    </dd>
  );
}
