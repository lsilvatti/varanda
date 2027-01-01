import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CustomIntegration } from "@varanda/contract";
import { addIntegration, fetchIntegrations, updateIntegration } from "../api.ts";
import { pageQueryKey } from "../page/use-page.ts";
import { integrationReportsQueryKey } from "./use-integration-report.ts";

export const integrationsQueryKey = ["integrations"];

/** Ready-made and Administrator Integrations, refreshed whenever one changes. */
export const useIntegrations = (enabled = true) =>
  useQuery({
    queryKey: integrationsQueryKey,
    queryFn: fetchIntegrations,
    staleTime: Infinity,
    enabled,
  });

/** Runs a change to the Integration list and refreshes the cached list afterwards. */
export function useIntegrationChange<Values, Result>(request: (values: Values) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    scope: { id: "integrations" },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: integrationsQueryKey }),
  });
}

/**
 * Creates an Integration, or edits the one with this identifier. An edit can make its Services
 * forget their keys, so what is known of the Page is read again before the next edit of it.
 */
export function useIntegrationSave(id: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (definition: CustomIntegration) =>
      id === undefined ? addIntegration(definition) : updateIntegration(id, definition),
    scope: { id: "integrations" },
    onSuccess: () => {
      const changed = [integrationsQueryKey];
      if (id !== undefined) changed.push(pageQueryKey, integrationReportsQueryKey);
      return Promise.all(changed.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}
