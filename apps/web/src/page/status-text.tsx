import type { Status } from "@varanda/contract";
import { useTranslation } from "react-i18next";

type Props = {
  status: Status;
  /** Leaves out since when a Service is offline. */
  isShort?: boolean | undefined;
  /** Leaves out what the color of the dot tells, except for screen readers. */
  hasDot?: boolean | undefined;
};

export function StatusText({ status, isShort, hasDot }: Props) {
  const { t } = useTranslation();
  const text = useStatusText()(status, isShort);
  const { state, latencyInMilliseconds: latency } = status;
  if (!hasDot || state !== "online" || latency === null) return text;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{t("status.latency", { latency })}</span>
    </>
  );
}

/** For where only text fits, such as an attribute. */
export function useStatusText() {
  const { t } = useTranslation();
  const momentOf = useMoment();
  return ({ state, since, latencyInMilliseconds }: Status, isShort = false) => {
    if (state === "unknown") return t("status.unknown");
    if (state === "online") {
      return latencyInMilliseconds === null
        ? t("status.online")
        : t("status.onlineWithLatency", { latency: latencyInMilliseconds });
    }
    if (isShort) return t("status.offlineShort");
    return t("status.offline", { since: since && momentOf(since) });
  };
}

/** Just the time when it was today. */
export function useMoment() {
  const { language } = useTranslation().i18n;
  return (isoDate: string) => shortMoment(new Date(isoDate), language);
}

function shortMoment(moment: Date, language: string) {
  const isToday = moment.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(language, {
    dateStyle: isToday ? undefined : "short",
    timeStyle: "short",
  }).format(moment);
}
