import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Figures, ServerReport } from "@varanda/contract";
import { fetchServerReport } from "../api.ts";

const intervalInMilliseconds = 5_000;
export const serversQueryKey = ["servers"];
const queryKey = (id: string) => [...serversQueryKey, id];

const unknown: ServerReport = { state: "unknown", offlineSince: null, figures: null, history: [] };

/** Asks again and again while the tab is in sight. One that was never saved has nothing to ask. */
export function useServerReport(id: string, isSaved = true): ServerReport {
  const { data, isError } = useQuery({
    queryKey: queryKey(id),
    queryFn: () => fetchServerReport(id),
    enabled: isSaved,
    refetchInterval: intervalInMilliseconds,
    retry: false,
  });
  // Without an answer from Varanda itself, the last figures are no longer current.
  return (!isError && data) || unknown;
}

/** Shows what a test found, before the server is saved. */
export function useShowFigures(id: string) {
  const queryClient = useQueryClient();
  return (figures: Figures) =>
    queryClient.setQueryData<ServerReport>(queryKey(id), {
      state: "online",
      offlineSince: null,
      figures,
      history: [],
    });
}
