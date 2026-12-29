import type { Icon } from "@varanda/contract";
import { storeIcon, uploadImage } from "../api.ts";
import { imageUrl } from "../theme/current-theme.ts";
import { brightnessOf } from "./brightness.ts";

/**
 * Of two images, the brighter one goes on dark surfaces. Measured, because the collection says
 * which is which in two opposite ways.
 */
export async function chooseIcon(name: string): Promise<Icon> {
  const { imageIds } = await storeIcon(name);
  const measured = await Promise.all(
    imageIds.map(async (id) => ({ id, brightness: await measure(imageUrl(id)) })),
  );
  const [darker, brighter] = measured.sort((a, b) => a.brightness - b.brightness);
  if (!darker) throw new Error("An icon has at least one image");
  return { imageId: darker.id, onDarkImageId: brighter?.id ?? null };
}

export const uploadIcon = async (file: File): Promise<Icon> => ({
  imageId: await uploadImage(file),
  onDarkImageId: null,
});

const size = 32;

async function measure(url: string) {
  const image = new Image(size, size);
  image.src = url;
  try {
    await image.decode();
    const context = new OffscreenCanvas(size, size).getContext("2d");
    if (!context) return 0;
    context.drawImage(image, 0, 0, size, size);
    return brightnessOf(context.getImageData(0, 0, size, size).data);
  } catch {
    // An image this browser cannot draw. Either of the two is better than none.
    return 0;
  }
}
