import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Access } from "@varanda/contract";
import { fetchAccess } from "./api.ts";
import { keepEditingToken } from "./editing.ts";

const queryKey = ["access"];

const accessQuery = {
  queryKey,
  async queryFn({ client }: { client: QueryClient }) {
    const access = await fetchAccess();
    const known = client.getQueryData<Access>(queryKey);
    if (known && known.state !== access.state) forgetTheRest(client);
    lockWithoutAccess(access);
    return access;
  },
};

export const useAccess = () => useQuery(accessQuery);

/** Whether there is a login to end. False on an Open Network. Only reads what `useAccess` already found out. */
export const useCanLogOut = () =>
  useQuery({ ...accessQuery, enabled: false }).data?.canLogOut === true;

/** For requests that change who is logged in: the answer decides which screen comes next. */
export function useAccessChange<Input = void>(request: (input: Input) => Promise<Access>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (access) => {
      forgetTheRest(queryClient);
      lockWithoutAccess(access);
      queryClient.setQueryData(queryKey, access);
    },
  });
}

/** For when the server refuses something, or when the Open Networks may have changed. */
export const refreshAccess = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });

/** Whoever logs in next has to give the Editing Password themselves. */
const lockWithoutAccess = ({ state }: Access) => {
  if (state !== "administrator") keepEditingToken(undefined);
};

/** Leaves nothing behind from whoever was here before. */
const forgetTheRest = (queryClient: QueryClient) =>
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKey[0] });
