import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Access } from "@varanda/contract";
import { fetchAccess } from "./api.ts";

const queryKey = ["access"];

export const useAccess = () => useQuery({ queryKey, queryFn: fetchAccess });

/** For requests that change who is logged in: the answer decides which screen comes next. */
export function useAccessChange<Input = void>(request: (input: Input) => Promise<Access>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (access) => queryClient.setQueryData(queryKey, access),
  });
}
