import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Access } from "@varanda/contract";
import { fetchAccess } from "./api.ts";

export const accessQueryKey = ["access"];

export const useAccess = () => useQuery({ queryKey: accessQueryKey, queryFn: fetchAccess });

/** For requests that change who is logged in: the answer decides which screen comes next. */
export function useAccessChange<Input = void>(request: (input: Input) => Promise<Access>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (access) => {
      // Leaves nothing from the previous session behind.
      queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== accessQueryKey[0] });
      queryClient.setQueryData(accessQueryKey, access);
    },
  });
}
