import type { OutputFormat, Settings } from "../types";

export const ACCEPTED_MIME = ["image/jpeg", "image/png", "image/webp"];

export interface Encoded {
  blob: Blob;
  width: number;
  height: number;
}

export async function readDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  const bmp = await createImageBitmap(blob);
  const d = { width: bmp.width, height: bmp.height };
  bmp.close();
  return d;
}

function toBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas encoding failed"))),
      mime,
      quality,
    );
  });
}

export function targetMime(format: OutputFormat, sourceMime: string): string {
  switch (format) {
    case "webp":
      return "image/webp";
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    default:
      return ACCEPTED_MIME.includes(sourceMime) ? sourceMime : "image/jpeg";
  }
}

/** Scales an image so its longest edge is at most `maxDim` (never upscales). */
export async function resizeImage(
  source: Blob,
  opts: { maxDim: number; mime: string; quality: number },
): Promise<Encoded> {
  const bmp = await createImageBitmap(source);
  try {
    const scale = Math.min(1, opts.maxDim / Math.max(bmp.width, bmp.height));
    const width = Math.max(1, Math.round(bmp.width * scale));
    const height = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas is not available");
    if (opts.mime === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, width, height);
    const blob = await toBlob(canvas, opts.mime, opts.quality / 100);
    return { blob, width, height };
  } finally {
    bmp.close();
  }
}

export function processingOptions(s: Settings, sourceMime: string) {
  return {
    mime: targetMime(s.outputFormat, sourceMime),
    quality: s.quality,
  };
}
