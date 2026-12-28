import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import type { Access } from "@varanda/contract";
import { accessQueryKey } from "./access.ts";
import { ApiError } from "./api.ts";

export function createQueryClient() {
  // A session can end while the page is open. Any request that finds out leads back to login.
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.code === "not-logged-in") {
      queryClient.setQueryData(accessQueryKey, { state: "logged-out" } satisfies Access);
    }
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: { queries: { retry: (failures, error) => failures < 3 && isTemporary(error) } },
  });
  return queryClient;
}

const isTemporary = (error: Error) =>
  !(error instanceof ApiError) || error.code === "internal-error";
