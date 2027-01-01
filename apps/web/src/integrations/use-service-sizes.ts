import { contentOf, groupsOf, type Page, type Service, shownSize } from "@varanda/contract";
import { useIsVisitor } from "../access.ts";
import { useIntegrations } from "./use-integrations.ts";

const needsDefinition = ({ shownAs, integration }: Service) =>
  shownAs === "banner" && integration !== null;

/**
 * How large each Banner is. It depends on the definitions of the Integrations, which a Visitor does
 * not receive: the server already decided the sizes in their Page.
 */
export function useServiceSizes(page: Page | undefined) {
  const isVisitor = useIsVisitor();
  const services = page ? groupsOf(page).flatMap(({ services }) => services) : [];
  const { data, isLoading, failureCount } = useIntegrations(
    !isVisitor && services.some(needsDefinition),
  );
  return {
    /** Ends at the first failure, as the Page is worth more than the right sizes. */
    isPending: isLoading && failureCount === 0,
    contentOf: ({ integration }: Service) =>
      contentOf(
        integration,
        data?.integrations.find(({ id }) => id === integration?.integrationId)?.definition,
      ),
    sizeOf(service: Service) {
      return shownSize(service.size, this.contentOf(service));
    },
  };
}
