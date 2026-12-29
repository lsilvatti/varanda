import { useTranslation } from "react-i18next";
import { useMinute } from "../theme/use-appearance.ts";

/** By the clock of the browser, in the language of Varanda. */
export function Clock() {
  const { i18n } = useTranslation();
  const now = useMinute();
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, options).format(now);
  return (
    <time dateTime={now.toISOString()} className="varanda-clock">
      <span className="varanda-clock-time">{format({ timeStyle: "short" })}</span>
      <span className="varanda-clock-date">
        {format({ weekday: "short", day: "numeric", month: "short" })}
      </span>
    </time>
  );
}
