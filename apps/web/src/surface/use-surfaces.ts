import type { Group, Header, Server, Service, Surface } from "@varanda/contract";
import type { CSSProperties } from "react";
import { textOn } from "../theme/color.ts";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import {
  iconBackgroundOn,
  inkOn,
  meterVariables,
  resolveSurface,
  surfaceVariables,
} from "./surface.ts";

/** Paints the Header, Groups and Services in the current Theme, each with what was chosen for it. */
export function useSurfaces() {
  const { look, palette } = useCurrentTheme();
  const { blockSurface } = look;
  const resolve = (...levels: Surface[]) => resolveSurface(blockSurface, ...levels);
  const inkOnBackground = (background: Surface | null) =>
    inkOn(resolve(background ?? { opacityInPercent: 0 }), palette);

  const iconSurroundings = (behind: string): IconSurroundings => ({
    isSurfaceDark: isDark(behind),
    isBackgroundDark: isDark(palette[iconBackgroundOn(behind, palette)]),
  });

  return {
    ofGroup: (group: Group): GroupSurface => ({
      background: group.background && surfaceVariables(resolve(group.background), palette),
      // Without anything behind it, the name stands on the wallpaper.
      nameInk: group.hasNameBackground ? undefined : inkOnBackground(group.background).ink,
    }),
    ofService: (group: Group, service: Service): ServiceSurface => {
      const surface = resolve(group.serviceSurface, service.surface);
      const base = inkOnBackground(group.background).behind;
      return {
        style: surfaceVariables(surface, palette, base),
        icon: iconSurroundings(inkOn(surface, palette, base).behind),
      };
    },
    ofServer: ({ surface: own }: Server) => {
      const surface = resolve(own);
      const { behind } = inkOn(surface, palette);
      return { ...surfaceVariables(surface, palette), ...meterVariables(behind, palette) };
    },
    ofHeader: ({ background, partSurface, parts }: Header) => {
      const base = inkOnBackground(background?.surface ?? null).behind;
      /** Also for what is not a part of the Page's own, which has only the look of them all. */
      const surfaceOf = (kind: string) =>
        resolve(partSurface, parts.find((part) => part.kind === kind)?.surface ?? {});
      return {
        background: background && surfaceVariables(resolve(background.surface), palette),
        ofPart: (kind: string) => surfaceVariables(surfaceOf(kind), palette, base),
        shortcutIcon: iconSurroundings(inkOn(surfaceOf("shortcuts"), palette, base).behind),
      };
    },
  };
}

export type GroupSurface = {
  background: CSSProperties | null;
  nameInk: string | undefined;
};

/** Whether an icon needs its version for dark surfaces, without and with a background of its own. */
export type IconSurroundings = { isSurfaceDark: boolean; isBackgroundDark: boolean };

export type ServiceSurface = { style: CSSProperties; icon: IconSurroundings };

const isDark = (color: string) => textOn(color) === "#ffffff";
