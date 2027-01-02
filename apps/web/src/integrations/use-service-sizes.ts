import { contentOf, type Service, type ServiceSize, shownSize } from "@varanda/contract";
import { useIntegrations } from "./use-integrations.ts";
import { useLastReports } from "./use-last-reports.ts";

const needsDefinition = ({ shownAs, integration }: Service) =>
  shownAs === "banner" && integration !== null;

/** How large each Banner is. It depends on the definitions of the Integrations. */
export function useServiceSizes(services: Service[]) {
  const { data, isLoading, failureCount, errorUpdateCount } = useIntegrations(
    services.some(needsDefinition),
  );
  const reportOf = useLastReports(services);
  const contentOfService = ({ integration }: Service) =>
    contentOf(
      integration,
      data?.integrations.find(({ id }) => id === integration?.integrationId)?.definition,
    );
  const sizeAs = (size: ServiceSize | null, service: Service) =>
    shownSize(size, contentOfService(service), reportOf(service)?.hasRows === true);
  return {
    /**
     * Ends at the first failure, as the Page is worth more than the right sizes. Asking again counts
     * the failures from zero, and must not take away the Page already in sight.
     */
    isPending: isLoading && failureCount === 0 && errorUpdateCount === 0,
    contentOf: contentOfService,
    reportOf,
    sizeOf: (service: Service) => sizeAs(service.size, service),
    automaticSizeOf: (service: Service) => sizeAs(null, service),
  };
}
