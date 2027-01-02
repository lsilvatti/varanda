import type { CobogoPattern } from "@varanda/contract";
import { cobogoOpenings, symbolPatternOf } from "../theme/cobogo-block.ts";
import { imageUrl } from "../theme/current-theme.ts";
import { useCurrentTheme, useIdentity } from "../theme/use-appearance.ts";

export function Brand() {
  const { name, logoId } = useIdentity();
  return (
    <div className="varanda-brand flex min-w-0 items-center gap-3">
      {logoId ? (
        <img
          src={imageUrl(logoId)}
          alt=""
          className="varanda-brand-icon size-10 flex-none object-contain"
        />
      ) : (
        <VarandaSymbol className="varanda-brand-icon size-10 flex-none" />
      )}
      <h1 title={name} className="varanda-brand-name truncate">
        {name}
      </h1>
    </div>
  );
}

/** Varanda's own symbol, in the pattern of the wall and the colors of the Theme. */
export function VarandaSymbol({ className }: { className: string }) {
  const { look } = useCurrentTheme();
  return <CobogoBlock pattern={symbolPatternOf(look)} className={className} />;
}

type BlockProps = {
  pattern: CobogoPattern;
  className: string;
  /** Instead of the colors of the symbol. */
  colors?: { block: string; openings: string } | undefined;
};

/** One block of a cobogó wall. */
export function CobogoBlock({ pattern, className, colors }: BlockProps) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <rect
        width="100"
        height="100"
        rx="20"
        className="fill-primary"
        style={{ fill: colors?.block }}
      />
      <g className="fill-background" style={{ fill: colors?.openings }}>
        {cobogoOpenings[pattern].map(({ path, turn }) => (
          <path
            key={`${path} ${turn}`}
            d={path}
            transform={turn ? `rotate(${turn} 50 50)` : undefined}
          />
        ))}
      </g>
    </svg>
  );
}
