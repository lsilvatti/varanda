import type { Status } from "@varanda/contract";
import { useTranslation } from "react-i18next";

type Props = {
  status: Status;
  /** Leaves out since when a Service is offline. */
  isShort?: boolean | undefined;
};

export const StatusText = ({ status, isShort }: Props) => useStatusText()(status, isShort);

/** For where only text fits, such as an attribute. */
export function useStatusText() {
  const { t, i18n } = useTranslation();
  return ({ state, since, latencyInMilliseconds }: Status, isShort = false) => {
    if (state === "unknown") return t("status.unknown");
    if (state === "online") {
      return latencyInMilliseconds === null
        ? t("status.online")
        : t("status.onlineWithLatency", { latency: latencyInMilliseconds });
    }
    if (isShort) return t("status.offlineShort");
    return t("status.offline", { since: since && shortMoment(new Date(since), i18n.language) });
  };
}

/** Just the time when it was today. */
function shortMoment(moment: Date, language: string) {
  const isToday = moment.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(language, {
    dateStyle: isToday ? undefined : "short",
    timeStyle: "short",
  }).format(moment);
}
