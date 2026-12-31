import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchIntegrations } from "../api.ts";

export const integrationsQueryKey = ["integrations"];

/** Ready-made and Administrator Integrations, refreshed whenever one changes. */
export const useIntegrations = () =>
  useQuery({ queryKey: integrationsQueryKey, queryFn: fetchIntegrations, staleTime: Infinity });

/** Runs a change to the Integration list and refreshes the cached list afterwards. */
export function useIntegrationChange<Values, Result>(request: (values: Values) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    scope: { id: "integrations" },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: integrationsQueryKey }),
  });
}
