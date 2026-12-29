import type { Group, Service, Surface } from "@varanda/contract";
import type { CSSProperties } from "react";
import { inkOn, resolveSurface, surfaceVariables } from "../surface/surface.ts";
import { useCurrentTheme } from "../theme/use-appearance.ts";

/** Paints Groups and Services in the current Theme, each with what was chosen for it. */
export function useSurfaces() {
  const { look, palette } = useCurrentTheme();
  const { blockSurface } = look;
  const resolve = (...levels: Surface[]) => resolveSurface(blockSurface, ...levels);
  const inkOfGroup = ({ background }: Group) =>
    inkOn(resolve(background ?? { opacityInPercent: 0 }), palette);

  return {
    ofGroup: (group: Group): GroupSurface => ({
      background: group.background && surfaceVariables(resolve(group.background), palette),
      // Without anything behind it, the name stands on the wallpaper.
      nameInk: group.hasNameBackground ? undefined : inkOfGroup(group).ink,
    }),
    ofService: (group: Group, service: Service) =>
      surfaceVariables(
        resolve(group.serviceSurface, service.surface),
        palette,
        inkOfGroup(group).behind,
      ),
  };
}

export type GroupSurface = {
  background: CSSProperties | null;
  nameInk: string | undefined;
};
