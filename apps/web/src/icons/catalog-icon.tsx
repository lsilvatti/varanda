import type { Icon as StoredIcon } from "@varanda/contract";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "../components/index.ts";
import { imageUrl } from "../theme/current-theme.ts";

export const iconPreviewUrl = (name: string) => `/api/icons/${encodeURIComponent(name)}`;

type Props = {
  /** Stored Service icon, preferred when the Service already has one. */
  storedIcon?: StoredIcon | null | undefined;
  /** Dashboard Icons lookup name for an Integration or Server, e.g. "jellyfin" or "glances". */
  iconQuery?: string | undefined;
  /** Built-in line icon shown while loading, when offline, or when no Dashboard Icon exists. */
  fallback: IconName;
  /** Whether the surrounding panel surface is dark, to pick the matching stored icon version. */
  isOnDark?: boolean | undefined;
};

/**
 * Icon badge used in the Block Catalog and editor panel summaries: displays the real Dashboard
 * Icon (or the Service's stored icon) when available, and falls back smoothly to a line icon.
 */
export function CatalogIcon({ storedIcon, iconQuery, fallback, isOnDark = false }: Props) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<{ query: string; status: "loaded" | "error" }>();
  const query = iconQuery?.trim() || undefined;
  const status = query && state?.query === query ? state.status : "loading";

  useEffect(() => {
    const image = imageRef.current;
    if (query && image?.complete && image.naturalWidth > 0) {
      setState({ query, status: "loaded" });
    }
  }, [query]);

  if (storedIcon) {
    return (
      <span className="varanda-catalog-icon" data-has-image="true" aria-hidden="true">
        <img
          src={imageUrl((isOnDark && storedIcon.onDarkImageId) || storedIcon.imageId)}
          alt=""
          className="varanda-catalog-icon-image"
        />
      </span>
    );
  }

  return (
    <span
      className="varanda-catalog-icon"
      data-has-image={status === "loaded" ? "true" : undefined}
      aria-hidden="true"
    >
      {status !== "loaded" && <Icon name={fallback} />}
      {query && status !== "error" && (
        <img
          key={query}
          ref={imageRef}
          src={iconPreviewUrl(query)}
          alt=""
          className="varanda-catalog-icon-image"
          hidden={status !== "loaded"}
          onLoad={() => setState({ query, status: "loaded" })}
          onError={() => setState({ query, status: "error" })}
        />
      )}
    </span>
  );
}
