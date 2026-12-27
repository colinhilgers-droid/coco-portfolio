// Web copies: files that are safe to publish. They are resized, and all hidden
// data (GPS position, camera serial number...) is removed.
// The size is part of the file name, for example: web-<id>_2000x1333.webp
// Each copy has a smaller version for the gallery: web-<id>_2000x1333_s.webp

const LARGE_SIDE = 2000;
const SMALL_SIDE = 1100;
const WEB_COPY = /^web-[0-9a-f-]+_(\d+)x(\d+)\.(webp|jpg)$/;

export function isWebCopy(path: string): boolean {
  return WEB_COPY.test(path);
}

// Path of the small version (older photos only have one file)
export function smallPath(path: string): string {
  return isWebCopy(path) ? path.replace(/\.(webp|jpg)$/, "_s.$1") : path;
}

// Width divided by height, or null for older photos
export function ratioFromPath(path: string): number | null {
  const match = path.match(WEB_COPY);
  return match ? Number(match[1]) / Number(match[2]) : null;
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Drawing the photo on a new canvas keeps the pixels only, not the hidden data
async function resize(image: HTMLImageElement, longestSide: number) {
  const scale = Math.min(
    1,
    longestSide / Math.max(image.naturalWidth, image.naturalHeight)
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);

  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot resize photos.");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  // Some browsers (Safari) cannot create WebP files: use JPEG instead
  let blob = await toBlob("image/webp", 0.84);
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg", 0.86);
  if (!blob) throw new Error("The photo could not be resized.");

  return { blob, width: canvas.width, height: canvas.height };
}

export async function makeWebCopies(file: Blob) {
  const image = await loadImage(file);
  const large = await resize(image, LARGE_SIDE);
  const small = await resize(image, SMALL_SIDE);
  const extension = large.blob.type === "image/webp" ? "webp" : "jpg";
  const path = `web-${crypto.randomUUID()}_${large.width}x${large.height}.${extension}`;

  return [
    { path, blob: large.blob },
    { path: smallPath(path), blob: small.blob },
  ];
}
