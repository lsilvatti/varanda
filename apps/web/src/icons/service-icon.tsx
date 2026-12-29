import type { Service } from "@varanda/contract";
import type { IconSurroundings } from "../surface/use-surfaces.ts";
import { imageUrl } from "../theme/current-theme.ts";

type Props = {
  service: Service;
  isOffline: boolean;
  surroundings: IconSurroundings;
};

/** The chosen icon, or the first letter of the name. Hidden from screen readers, who get the name. */
export function ServiceIcon({ service, isOffline, surroundings }: Props) {
  const { icon, name, hasIconBackground } = service;
  // Always when offline, or an icon could vanish on the red.
  const hasBackground = !icon || hasIconBackground || isOffline;
  const isOnDark = hasBackground ? surroundings.isBackgroundDark : surroundings.isSurfaceDark;
  return (
    <span
      aria-hidden="true"
      data-has-background={hasBackground || undefined}
      className="varanda-service-icon"
    >
      {icon ? (
        <img
          src={imageUrl((isOnDark && icon.onDarkImageId) || icon.imageId)}
          alt=""
          className="varanda-service-image"
        />
      ) : (
        Array.from(name)[0]
      )}
    </span>
  );
}
