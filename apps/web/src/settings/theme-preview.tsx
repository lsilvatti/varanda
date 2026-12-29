import type { CSSProperties } from "react";
import { resolveSurface, surfaceVariables } from "../surface/surface.ts";
import { createPalette, type Look, type Palette } from "../theme/palette.ts";
import { themeVariables } from "../theme/variables.ts";

type Props = { look: Look; palette?: Palette | undefined };

/** A small drawing of the page. It sets the variables of the Theme for itself alone. */
export function ThemePreview({ look, palette = createPalette(look) }: Props) {
  const variables = themeVariables(look, palette);
  return (
    <span
      aria-hidden="true"
      style={variables as CSSProperties}
      className="relative flex h-32 flex-col justify-center gap-2 overflow-hidden rounded-xl border border-line bg-background px-6 text-ink"
    >
      <span
        className="absolute inset-[calc(var(--varanda-wallpaper-blur)*-1)]"
        style={{
          background: "var(--varanda-wallpaper)",
          // The page is about four times larger than this drawing.
          filter: "blur(calc(var(--varanda-wallpaper-blur) / 4))",
          ...(look.background.kind === "cobogo" && { backgroundSize: "auto 100%" }),
        }}
      />
      <span
        className="varanda-surface relative flex items-center gap-2 rounded-[var(--surface-radius,0.5rem)] p-2"
        style={surfaceVariables(resolveSurface(look.blockSurface), palette)}
      >
        <span className="size-6 flex-none rounded-md bg-[var(--surface-icon,var(--varanda-accent))]" />
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="h-1.5 w-3/5 rounded-full bg-[var(--surface-ink,var(--varanda-ink))]" />
          <span className="h-1 w-2/5 rounded-full bg-[var(--surface-muted,var(--varanda-muted))]" />
        </span>
        <span className="h-4 w-8 flex-none rounded-md bg-primary" />
      </span>
    </span>
  );
}
