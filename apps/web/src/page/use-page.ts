import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchPage, savePage } from "../api.ts";
import { integrationReportsQueryKey } from "../integrations/use-integration-report.ts";
import { serversQueryKey } from "../servers/use-server-report.ts";
import { statusesQueryKey } from "./use-statuses.ts";

export const pageQueryKey = ["page"];

export const usePage = (enabled = true) =>
  useQuery({ queryKey: pageQueryKey, queryFn: fetchPage, enabled });

export function usePageSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: savePage,
    onSuccess: (page) => {
      queryClient.setQueryData(pageQueryKey, page);
      queryClient.invalidateQueries({ queryKey: statusesQueryKey });
      queryClient.invalidateQueries({ queryKey: serversQueryKey });
      queryClient.invalidateQueries({ queryKey: integrationReportsQueryKey });
    },
  });
}
