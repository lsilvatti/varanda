import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Page } from "@varanda/contract";
import { fetchPage } from "../api.ts";
import { statusesQueryKey } from "./use-statuses.ts";

const queryKey = ["page"];
const mutationKey = ["page-change"];

export const usePage = (enabled = true) => useQuery({ queryKey, queryFn: fetchPage, enabled });

/**
 * For requests that change the page: the server answers with the updated one. A preview shows the
 * result without waiting for the answer, so that what was dropped stays where it was dropped.
 */
export function usePageChange<Input>(
  request: (input: Input) => Promise<Page>,
  preview?: (page: Page, input: Input) => Page,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey,
    // One after the other, because each is made on the result of the one before.
    scope: { id: "page" },
    mutationFn: request,
    onMutate: (input) => {
      if (!preview) return;
      queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Page>(queryKey, (page) => page && preview(page, input));
    },
    onSuccess: (page) => {
      // While others wait, their preview is more recent than this answer.
      if (queryClient.isMutating({ mutationKey }) === 1) queryClient.setQueryData(queryKey, page);
      queryClient.invalidateQueries({ queryKey: statusesQueryKey });
    },
    onError: () => {
      if (preview) queryClient.invalidateQueries({ queryKey });
    },
  });
}
