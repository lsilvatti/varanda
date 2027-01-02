import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { refreshAccess } from "./access.ts";
import { ApiError } from "./api.ts";
import { askToUnlock } from "./editing.ts";

export function createQueryClient() {
  // A session can end while the page is open. Any request may be the one that finds out.
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.code === "not-logged-in") {
      refreshAccess(queryClient);
    }
    // The server forgot who unlocked editing, as when it restarts. Nothing on the screen is lost:
    // the window opens over it, and then what was refused can be tried again.
    if (error instanceof ApiError && error.code === "editing-locked") {
      askToUnlock(() =>
        queryClient.invalidateQueries({ predicate: ({ state }) => state.status === "error" }),
      );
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
