import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Access } from "@varanda/contract";
import { fetchAccess } from "./api.ts";

const queryKey = ["access"];

const accessQuery = {
  queryKey,
  async queryFn({ client }: { client: QueryClient }) {
    const access = await fetchAccess();
    const known = client.getQueryData<Access>(queryKey);
    if (known && known.state !== access.state) forgetTheRest(client);
    return access;
  },
};

export const useAccess = () => useQuery(accessQuery);

/** Whether the Page is seen without a login. Only reads what `useAccess` already found out. */
export const useIsVisitor = () =>
  useQuery({ ...accessQuery, enabled: false }).data?.state === "visitor";

/** For requests that change who is logged in: the answer decides which screen comes next. */
export function useAccessChange<Input = void>(request: (input: Input) => Promise<Access>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (access) => {
      forgetTheRest(queryClient);
      queryClient.setQueryData(queryKey, access);
    },
  });
}

/** For when the server refuses something: the session ended, or the network is no longer open. */
export const refreshAccess = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });

/** Leaves nothing behind from whoever was here before. */
const forgetTheRest = (queryClient: QueryClient) =>
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKey[0] });
