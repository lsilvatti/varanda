import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Page } from "@varanda/contract";
import { fetchPage } from "../api.ts";
import { statusesQueryKey } from "./use-statuses.ts";

const queryKey = ["page"];

export const usePage = () => useQuery({ queryKey, queryFn: fetchPage });

/** For requests that change the page: the server answers with the updated one. */
export function usePageChange<Input>(request: (input: Input) => Promise<Page>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (page) => {
      queryClient.setQueryData(queryKey, page);
      queryClient.invalidateQueries({ queryKey: statusesQueryKey });
    },
  });
}
