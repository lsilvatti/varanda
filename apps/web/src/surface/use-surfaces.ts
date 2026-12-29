import type { Group, Header, Service, Surface } from "@varanda/contract";
import type { CSSProperties } from "react";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { inkOn, resolveSurface, surfaceVariables } from "./surface.ts";

/** Paints the Header, Groups and Services in the current Theme, each with what was chosen for it. */
export function useSurfaces() {
  const { look, palette } = useCurrentTheme();
  const { blockSurface } = look;
  const resolve = (...levels: Surface[]) => resolveSurface(blockSurface, ...levels);
  const inkOnBackground = (background: Surface | null) =>
    inkOn(resolve(background ?? { opacityInPercent: 0 }), palette);

  return {
    ofGroup: (group: Group): GroupSurface => ({
      background: group.background && surfaceVariables(resolve(group.background), palette),
      // Without anything behind it, the name stands on the wallpaper.
      nameInk: group.hasNameBackground ? undefined : inkOnBackground(group.background).ink,
    }),
    ofService: (group: Group, service: Service) =>
      surfaceVariables(
        resolve(group.serviceSurface, service.surface),
        palette,
        inkOnBackground(group.background).behind,
      ),
    ofHeader: ({ background, partSurface, parts }: Header) => ({
      background: background && surfaceVariables(resolve(background.surface), palette),
      /** Also for what is not a part of the Page's own, which has only the look of them all. */
      ofPart: (kind: string) =>
        surfaceVariables(
          resolve(partSurface, parts.find((part) => part.kind === kind)?.surface ?? {}),
          palette,
          inkOnBackground(background?.surface ?? null).behind,
        ),
    }),
  };
}

export type GroupSurface = {
  background: CSSProperties | null;
  nameInk: string | undefined;
};
