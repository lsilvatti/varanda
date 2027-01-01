import { contentOf, type Service, shownSize } from "@varanda/contract";
import { useIsVisitor } from "../access.ts";
import { useIntegrations } from "./use-integrations.ts";

const needsDefinition = ({ shownAs, integration }: Service) =>
  shownAs === "banner" && integration !== null;

/**
 * How large each Banner is. It depends on the definitions of the Integrations, which a Visitor does
 * not receive: the server already decided the sizes in their Page.
 */
export function useServiceSizes(services: Service[]) {
  const isVisitor = useIsVisitor();
  const { data, isLoading, failureCount, errorUpdateCount } = useIntegrations(
    !isVisitor && services.some(needsDefinition),
  );
  const contentOfService = ({ integration }: Service) =>
    contentOf(
      integration,
      data?.integrations.find(({ id }) => id === integration?.integrationId)?.definition,
    );
  return {
    /**
     * Ends at the first failure, as the Page is worth more than the right sizes. Asking again counts
     * the failures from zero, and must not take away the Page already in sight.
     */
    isPending: isLoading && failureCount === 0 && errorUpdateCount === 0,
    contentOf: contentOfService,
    sizeOf: (service: Service) => shownSize(service.size, contentOfService(service)),
  };
}
