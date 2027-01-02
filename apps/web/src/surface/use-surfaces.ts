import type { Group, Header, Server, Service, Surface } from "@varanda/contract";
import type { CSSProperties } from "react";
import { textOn } from "../theme/color.ts";
import { useCurrentTheme } from "../theme/use-appearance.ts";
import { headerLook } from "./header-look.ts";
import {
  iconBackgroundOn,
  inkOn,
  meterVariables,
  resolveSurface,
  surfaceVariables,
} from "./surface.ts";

/** Paints the Header, Groups, Servers and Services in the current Theme, each with what was chosen for it. */
export function useSurfaces() {
  const theme = useCurrentTheme();
  const { look, palette } = theme;
  const { headerSurface, groupSurface, serviceSurface, serverSurface } = look;
  const inkOnBackground = (base: Surface, background: Surface | null) =>
    inkOn(resolveSurface(base, background ?? { opacityInPercent: 0 }), palette);

  const iconSurroundings = (behind: string): IconSurroundings => ({
    isSurfaceDark: isDark(behind),
    isBackgroundDark: isDark(palette[iconBackgroundOn(behind, palette)]),
  });

  return {
    ofGroup: (group: Group): GroupSurface => ({
      background:
        group.background &&
        surfaceVariables(resolveSurface(groupSurface, group.background), palette),
      // Without a full Group background, the name plate takes the Theme's Group surface.
      nameSurface:
        group.hasNameBackground && !group.background
          ? surfaceVariables(resolveSurface(groupSurface), palette)
          : undefined,
      // Without anything behind it, the name stands on the wallpaper.
      nameInk: group.hasNameBackground
        ? undefined
        : inkOnBackground(groupSurface, group.background).ink,
    }),
    ofService: (group: Group, service: Service): ServiceSurface => {
      const surface = resolveSurface(serviceSurface, group.serviceSurface, service.surface);
      const base = inkOnBackground(groupSurface, group.background).behind;
      return {
        style: surfaceVariables(surface, palette, base),
        icon: iconSurroundings(inkOn(surface, palette, base).behind),
      };
    },
    ofServer: ({ surface: own }: Server) => {
      const surface = resolveSurface(serverSurface, own);
      return { ...surfaceVariables(surface, palette), ...meterVariables(surface, palette) };
    },
    ofHeader: (header: Header) => {
      const { background, partLevels } = headerLook(theme, header);
      const base = inkOnBackground(headerSurface, background?.surface ?? null).behind;
      /** Also for what is not a part of the Page's own, which has only the look of them all. */
      const surfaceOf = (kind: string) => {
        const own = header.parts.find((part) => part.kind === kind)?.surface;
        return resolveSurface(...partLevels(kind, own), own ?? {});
      };
      return {
        shape: background?.shape,
        background:
          background &&
          surfaceVariables(resolveSurface(headerSurface, background.surface), palette),
        ofPart: (kind: string) => surfaceVariables(surfaceOf(kind), palette, base),
        shortcutIcon: iconSurroundings(inkOn(surfaceOf("shortcuts"), palette, base).behind),
      };
    },
  };
}

export type GroupSurface = {
  background: CSSProperties | null;
  nameSurface: CSSProperties | undefined;
  nameInk: string | undefined;
};

/** Whether an icon needs its version for dark surfaces, without and with a background of its own. */
export type IconSurroundings = { isSurfaceDark: boolean; isBackgroundDark: boolean };

export type ServiceSurface = { style: CSSProperties; icon: IconSurroundings };

const isDark = (color: string) => textOn(color) === "#ffffff";
