import { useQuery } from "@tanstack/react-query";
import {
  type IntegrationReport,
  type Service,
  usualIntegrationIntervalInSeconds,
} from "@varanda/contract";
import { fetchIntegrationReport } from "../api.ts";
import { useSettings } from "../settings/use-settings.ts";

export const integrationReportsQueryKey = ["service-figures"];

/** By Integration too, so that what one Integration answered is never shown for another. */
export const integrationReportQueryKey = (serviceId: string, integrationId: string) => [
  ...integrationReportsQueryKey,
  serviceId,
  integrationId,
];

export type IntegrationReportState =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "ready"; report: IntegrationReport }
  | { state: "unavailable" };

/**
 * Polls a Banner's Integration figures while the Page is in sight, honoring
 * `integrationIntervalInSeconds`. Tiles never poll.
 */
export function useIntegrationReport(service: Service, enabled = true): IntegrationReportState {
  const intervalInSeconds =
    useSettings().data?.integrationIntervalInSeconds ?? usualIntegrationIntervalInSeconds;
  const integrationId = service.integration?.integrationId;
  const shouldPoll = enabled && service.shownAs === "banner" && integrationId !== undefined;

  const { data, isPending, isError } = useQuery({
    queryKey: integrationReportQueryKey(service.id, integrationId ?? ""),
    queryFn: () => fetchIntegrationReport(service.id),
    enabled: shouldPoll,
    refetchInterval: intervalInSeconds * 1000,
    refetchIntervalInBackground: false,
    retry: false,
  });

  if (!shouldPoll) return { state: "idle" };
  if (isError) {
    // If Varanda itself stops answering after a previous read, keep the labels and turn values into dashes.
    if (data) {
      return {
        state: "ready",
        report: {
          figures: data.figures.map((figure) => ({ ...figure, value: null })),
          list: null,
          failure: null,
        },
      };
    }
    return { state: "unavailable" };
  }
  if (isPending || !data) return { state: "loading" };
  return { state: "ready", report: data };
}
