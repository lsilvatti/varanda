import { type IntegrationReport, maximumListRows } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { formatProgressPercent } from "./format-figure.ts";

type List = NonNullable<IntegrationReport["list"]>;
type ListRow = List["rows"][number];

/** The list of an Integration, and how many more there are. */
export function IntegrationRows({ rows, remainingCount }: List) {
  const { t, i18n } = useTranslation();
  if (rows.length === 0) return null;
  return (
    <>
      <ul className="varanda-service-list">
        {withStableKeys(rows.slice(0, maximumListRows)).map(({ key, row }) => {
          const progress =
            row.progressPercent === null ? null : Math.min(100, Math.max(0, row.progressPercent));
          const formattedProgress =
            progress === null ? null : formatProgressPercent(progress, i18n.language);
          return (
            <li key={key} className="varanda-service-list-row">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 min-w-0">
                <span className="varanda-service-list-title">{row.title}</span>
                {row.detail && <span className="varanda-service-list-detail">{row.detail}</span>}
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
