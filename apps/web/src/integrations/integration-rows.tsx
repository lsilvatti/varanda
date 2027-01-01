import { type IntegrationReport, maximumListRows, type ServiceSize } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { formatProgressPercent } from "./format-figure.ts";
import { type Room, rooms, rowsFor, shownIn } from "./rows-for.ts";

type List = NonNullable<IntegrationReport["list"]>;
type ListRow = List["rows"][number];
type Props = List & {
  size: ServiceSize;
  /** How many there are above the list. */
  figures: number;
};

/** The rows of a list that fit in its Banner, and how many more there are. */
export function IntegrationRows({ rows, remainingCount, size, figures }: Props) {
  const { t } = useTranslation();
  if (rows.length === 0) return null;
  const all = rows.length + remainingCount;
  const limits = rowsFor(size, figures, all);
  const leftOutIn = (room: Room) => {
    // A list that is only a hint of itself does not say how much is missing.
    const isWhole = size === "large" || (size === "wide" && room === "wide");
    return isWhole ? all - Math.min(rows.length, limits[room]) : 0;
  };
  const counts = [...new Set(rooms.map(leftOutIn))].filter((count) => count > 0);
  const most = Math.min(maximumListRows, Math.max(...Object.values(limits)));
  return (
    <div data-at={shownIn((room) => limits[room] > 0)} className="varanda-service-list-part">
      <ul className="varanda-service-list">
        {withStableKeys(rows.slice(0, most)).map(({ key, row }, index) => (
          <Row key={key} row={row} shownIn={shownIn((room) => index < limits[room])} />
        ))}
      </ul>
      {counts.map((count) => (
        <p
          key={count}
          data-at={shownIn((room) => leftOutIn(room) === count)}
          className="varanda-service-list-more"
        >
          {t("integration.more", { count })}
        </p>
      ))}
    </div>
  );
}

function Row({ row, shownIn }: { row: ListRow; shownIn: string | undefined }) {
  const { i18n } = useTranslation();
  const { title, detail, progressPercent } = row;
  const progress = progressPercent === null ? null : Math.min(100, Math.max(0, progressPercent));
  const written = progress === null ? undefined : formatProgressPercent(progress, i18n.language);
  return (
    <li data-at={shownIn} className="varanda-service-list-row">
      <div className="varanda-service-list-line">
        <span title={title} className="varanda-service-list-title">
          {title}
        </span>
        {detail && (
          <span title={detail} className="varanda-service-list-detail">
            {detail}
          </span>
        )}
        {written && <span className="varanda-service-progress-value">{written}</span>}
      </div>
      {progress === null ? (
        // So that every row is as tall, and nothing moves when one starts.
        <div aria-hidden="true" className="varanda-service-progress-bar" />
      ) : (
        <progress
          className="varanda-service-progress-bar"
          value={progress}
          max={100}
          aria-label={title}
          aria-valuetext={written}
        />
      )}
    </li>
  );
}

function withStableKeys(rows: ListRow[]) {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const base = `${row.title}\0${row.detail ?? ""}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { key: count === 1 ? base : `${base}\0${count}`, row };
  });
}
