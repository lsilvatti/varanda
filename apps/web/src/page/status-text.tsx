import type { Status } from "@varanda/contract";
import { useTranslation } from "react-i18next";

export function StatusText({ status }: { status: Status }) {
  const { t, i18n } = useTranslation();
  const { state, since, latencyInMilliseconds } = status;

  if (state === "unknown") return t("status.unknown");
  if (state === "online") {
    return latencyInMilliseconds === null
      ? t("status.online")
      : t("status.onlineWithLatency", { latency: latencyInMilliseconds });
  }
  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: "short", timeStyle: "short" });
  return t("status.offline", { since: since && format.format(new Date(since)) });
}
