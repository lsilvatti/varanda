import { imageUrl } from "../theme/current-theme.ts";
import { useIdentity } from "../theme/use-appearance.ts";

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
        <CobogoBlock className="varanda-brand-icon size-10 flex-none" />
      )}
      <h1 title={name} className="varanda-brand-name truncate font-bold text-3xl leading-tight">
        {name}
      </h1>
    </div>
  );
}

const leafTurns = [0, 90, 180, 270];

/** Varanda's own symbol, in the colors of the Theme. */
export function CobogoBlock({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <rect width="100" height="100" rx="20" className="fill-primary" />
      {leafTurns.map((turn) => (
        <path
          key={turn}
          d="M8 8C32 8 46 22 46 46C22 46 8 32 8 8Z"
          transform={`rotate(${turn} 50 50)`}
          className="fill-background"
        />
      ))}
    </svg>
  );
}
