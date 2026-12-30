import { useMutation } from "@tanstack/react-query";
import type { ThemeChoice, ThemeId } from "@varanda/contract";
import { type Dispatch, type SetStateAction, useState } from "react";
import { chooseTheme, saveCustomCss, saveIdentity, uploadImage } from "../api.ts";
import type { Section } from "../settings-address.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import {
  type Draft,
  failedSections,
  type Part,
  parts,
  unsavedSections,
  valuesOf,
} from "./draft.ts";
import type { PickedImage } from "./image-field.tsx";
import { sortedByTime } from "./theme-changes.ts";
import { useSettingsChange } from "./use-settings.ts";

/**
 * A file is sent again when the rest of its part fails, even if it arrived: the server forgets an
 * image that nothing uses when it restarts, and restarting may be why the rest failed.
 */
const storedId = ({ id, file }: PickedImage) => (file ? uploadImage(file) : id);

/**
 * Saves the parts that changed, one after the other, and stops at the first that fails. Each one
 * counts as saved from then on, so that saving again sends only the rest.
 */
export function useSave(draft: Draft, saved: Draft, setDraft: Dispatch<SetStateAction<Draft>>) {
  const [failed, setFailed] = useState<Section[]>([]);
  const settingsChange = useSettingsChange();
  const identityChange = useAppearanceChange(saveIdentity);
  const cssChange = useAppearanceChange(saveCustomCss);
  const choiceChange = useAppearanceChange(chooseTheme);

  async function saveIdentityWithImages() {
    const { language, name, logo, favicon } = valuesOf(draft).identity;
    const { identity } = await identityChange.mutateAsync({
      language,
      name,
      logoId: await storedId(logo),
      faviconId: await storedId(favicon),
    });
    // Another image may have been picked in the meantime.
    setDraft((current) => ({
      ...current,
      logo: current.logo === logo ? { id: identity.logoId } : current.logo,
      favicon: current.favicon === favicon ? { id: identity.faviconId } : current.favicon,
    }));
  }

  const requests: Record<Part, () => Promise<unknown>> = {
    settings: () => settingsChange.mutateAsync(valuesOf(draft).settings),
    identity: saveIdentityWithImages,
    css: () => cssChange.mutateAsync(valuesOf(draft).css.customCss),
    choice: () => choiceChange.mutateAsync(valuesOf(draft).choice),
  };

  const save = useMutation({
    mutationFn: async () => {
      for (const part of parts) {
        if (unsavedSections(part, draft, saved).length === 0) continue;
        try {
          await requests[part]();
        } catch (error) {
          setFailed(failedSections(part, error, draft, saved));
          throw error;
        }
      }
    },
    onSuccess: () =>
      setDraft((current) => ({ ...current, changes: sortedByTime(current.changes) })),
  });

  return { save, failed };
}

/**
 * Chooses a Theme without waiting for Save. The rest of the choice goes as it is saved, so that
 * nothing else of the draft is saved with it.
 */
export function useChoiceAtOnce(saved: ThemeChoice, onChosen: (themeId: ThemeId) => void) {
  const { mutateAsync } = useAppearanceChange(async (themeId: ThemeId) => {
    const appearance = await chooseTheme({ ...saved, themeId });
    onChosen(themeId);
    return appearance;
  });
  return mutateAsync;
}
