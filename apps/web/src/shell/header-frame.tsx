import type { Header } from "@varanda/contract";
import type { ReactNode } from "react";
import { useSurfaces } from "../surface/use-surfaces.ts";

type Props = {
  header: Header;
  /** From left to right. The kind finds the look of the part, and names it in custom CSS. */
  parts: { kind: string; content: ReactNode }[];
  /** Below the row, for what concerns it. */
  children?: ReactNode;
};

/** The row of parts at the top, on the background the Header has, if any. */
export function HeaderFrame({ header, parts, children }: Props) {
  const surfaces = useSurfaces().ofHeader(header);
  const shape = header.background?.shape;
  const background = surfaces.background && (
    <div
      aria-hidden="true"
      className="varanda-header-background varanda-surface"
      style={surfaces.background}
    />
  );
  return (
    <div className="varanda-header-frame" data-background={shape}>
      {shape === "band" && background}
      <div className="varanda-header-inner">
        <div className="varanda-header-row">
          {shape === "panel" && background}
          {parts.map(({ kind, content }) => (
            <div
              key={kind}
              data-part={kind}
              className="varanda-header-part varanda-surface"
              style={surfaces.ofPart(kind)}
            >
              {content}
            </div>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}
