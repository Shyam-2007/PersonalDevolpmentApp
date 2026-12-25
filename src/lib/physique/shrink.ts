/** Longest side of a saved photo, in pixels. */
const maxSide = 1600;

export function fitWithin(width: number, height: number, max = maxSide) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Redraws a photo as a JPEG of at most 1600 pixels, in the browser. Only the picture is copied,
 * so the location, time and camera details stored in the original never leave the device.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const size = fitWithin(image.naturalWidth, image.naturalHeight);
    const canvas = Object.assign(document.createElement("canvas"), size);
    canvas.getContext("2d")!.drawImage(image, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    if (!blob) throw new Error("The browser could not make a JPEG.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
