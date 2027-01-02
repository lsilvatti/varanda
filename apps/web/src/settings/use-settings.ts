import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshAccess } from "../access.ts";
import { fetchSettings, saveSettings } from "../api.ts";

const queryKey = ["settings"];
export const visitQueryKey = ["visit"];

export const useSettings = () => useQuery({ queryKey, queryFn: fetchSettings });

export function useSettingsChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKey, saved);
      queryClient.invalidateQueries({ queryKey: visitQueryKey });
      // The Open Networks decide whether this browser still needs a login.
      refreshAccess(queryClient);
    },
  });
}
