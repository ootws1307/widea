import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { LIMITS } from "./limits";

const MAX_SIDE = 1600;
const FORMATS = ["png", "jpeg", "webp", "gif", "heif"];
const ID = /^[0-9a-f-]{36}$/;

export type StoredImage = { id: string; width: number; height: number };

export class ImageError extends Error {}

export type ImageSize = "full" | "small";

function filePath(id: string, size: ImageSize) {
  const directory = process.env.UPLOAD_DIR || "./uploads";
  return path.join(/*turbopackIgnore: true*/ directory, `${id}${size === "small" ? "-small" : ""}.webp`);
}

/**
 * Re-encodes an upload to WebP and stores it. Re-encoding drops metadata such
 * as GPS positions and anything hidden in the file; animations are kept. Lists
 * use a smaller copy.
 */
export async function storeImage(input: Buffer): Promise<StoredImage> {
  if (input.byteLength > LIMITS.imageBytes) {
    throw new ImageError("Images can be up to 5 MB.");
  }

  let full, small;
  try {
    const source = sharp(input, { animated: true, limitInputPixels: 60_000_000 });
    const { format } = await source.metadata();
    if (!format || !FORMATS.includes(format)) throw new Error("unsupported format");
    full = await source
      .autoOrient()
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    small = await sharp(full.data, { animated: true })
      .resize(LIMITS.smallImage, LIMITS.smallImage, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
  } catch {
    throw new ImageError("That file is not a PNG, JPEG, WebP, GIF or AVIF image we can read.");
  }

  const id = randomUUID();
  await mkdir(path.dirname(filePath(id, "full")), { recursive: true });
  await writeFile(filePath(id, "full"), full.data);
  await writeFile(filePath(id, "small"), small);
  const { width, height, pageHeight } = full.info;
  return { id, width, height: pageHeight ?? height };
}

export async function readImage(id: string, size: ImageSize) {
  if (!ID.test(id)) return null;
  try {
    return await readFile(filePath(id, size));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function removeImages(ids: string[]) {
  const files = ids.flatMap((id) => [filePath(id, "full"), filePath(id, "small")]);
  await Promise.all(files.map((file) => rm(file, { force: true })));
}
