import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Figures, ServerReport, ServerTestRequest } from "@varanda/contract";
import { fetchServerReport } from "../api.ts";
import { connectionOf } from "./server-changes.ts";

const intervalInMilliseconds = 5_000;
export const serversQueryKey = ["servers"];
/** By connection too, so that what one address answered is never shown for another. */
export const reportQueryKey = (server: ServerTestRequest) => [
  ...serversQueryKey,
  server.id,
  connectionOf(server),
];

const unknown: ServerReport = { state: "unknown", offlineSince: null, figures: null, history: [] };

/**
 * Asks again and again while the tab is in sight. One that is not saved with this connection has
 * nothing to ask, as Varanda only knows the saved one.
 */
export function useServerReport(server: ServerTestRequest, isSaved = true): ServerReport {
  const { data, isError } = useQuery({
    queryKey: reportQueryKey(server),
    queryFn: () => fetchServerReport(server.id),
    enabled: isSaved,
    refetchInterval: intervalInMilliseconds,
    retry: false,
  });
  // Without an answer from Varanda itself, the last figures are no longer current.
  return (!isError && data) || unknown;
}

/** Shows what a test found, before the server is saved. */
export function useShowFigures() {
  const queryClient = useQueryClient();
  return (tested: ServerTestRequest, figures: Figures) =>
    queryClient.setQueryData<ServerReport>(reportQueryKey(tested), {
      state: "online",
      offlineSince: null,
      figures,
      history: [],
    });
}
