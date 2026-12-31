/**
 * Processing pipeline (frontend simulation).
 *
 * The *workflow* (steps, states, timings) is simulated so it can be
 * demonstrated without a backend, but the image work itself (decode, resize,
 * thumbnail encode) is performed for real in the browser with the Canvas API.
 *
 * INTEGRATION NOTE — later each step maps to cloud components:
 *   receive   -> R2 "object-created" event notification
 *   validate  -> Queue consumer Worker
 *   resize    -> Worker (Cloudflare Images / WASM)
 *   thumbnail -> Worker
 *   store     -> R2 put() + metadata write
 * Replace `runPipeline` with a call that enqueues a job and subscribes to
 * status updates; the UI only depends on ImageRecord.status/step.
 */
import { getBlob, putBlob } from "../lib/blobStore";
import { processingOptions, readDimensions, resizeImage } from "../lib/imageOps";
import type { ImageRecord, Settings, Speed, VariantInfo } from "../types";

export interface PipelineStep {
  id: string;
  label: string;
  description: string;
}

export const STEPS: PipelineStep[] = [
  { id: "receive", label: "Upload received", description: "Original stored and an object-created event is emitted." },
  { id: "validate", label: "Validate image", description: "Check the format, size and that the file decodes correctly." },
  { id: "resize", label: "Resize image", description: "Scale the image down to the configured maximum dimension." },
  { id: "thumbnail", label: "Generate thumbnail", description: "Create a small preview used by the gallery." },
  { id: "store", label: "Save results", description: "Write the processed image and thumbnail, then update metadata." },
];

export type StepState = "done" | "active" | "failed" | "idle";

export function stepState(rec: ImageRecord, i: number): StepState {
  switch (rec.status) {
    case "completed":
      return "done";
    case "processing":
      return i < rec.step ? "done" : i === rec.step ? "active" : "idle";
    case "failed": {
      const f = rec.failedStep ?? 0;
      return i < f ? "done" : i === f ? "failed" : "idle";
    }
    default:
      return "idle";
  }
}

export class PipelineError extends Error {
  step: number;
  constructor(step: number, message: string) {
    super(message);
    this.step = step;
  }
}

const SPEED_FACTOR: Record<Speed, number> = { fast: 0.35, normal: 1, slow: 2.2 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface PipelineResult {
  processed: VariantInfo;
  thumb: VariantInfo;
}

export async function runPipeline(
  rec: ImageRecord,
  settings: Settings,
  onStep: (step: number) => void,
  opts: { instant?: boolean } = {},
): Promise<PipelineResult> {
  const wait = (ms: number) => (opts.instant ? Promise.resolve() : sleep(ms * SPEED_FACTOR[settings.speed]));
  const { mime, quality } = processingOptions(settings, rec.mime);

  // 0 — upload received
  onStep(0);
  await wait(650);

  // 1 — validate
  onStep(1);
  const original = await getBlob(rec.id, "original");
  if (!original) throw new PipelineError(1, "Original file could not be found in local storage.");
  try {
    await readDimensions(original);
  } catch {
    throw new PipelineError(1, "The file could not be decoded as an image (possibly corrupt).");
  }
  await wait(800);

  // 2 — resize
  onStep(2);
  await wait(950);
  if (settings.simulateFailures && !opts.instant && Math.random() < 0.3) {
    throw new PipelineError(2, "Simulated worker timeout (demo failure injection is enabled in Settings).");
  }
  let resized;
  try {
    resized = await resizeImage(original, { maxDim: settings.maxDimension, mime, quality });
  } catch (e) {
    throw new PipelineError(2, e instanceof Error ? e.message : "Resize failed.");
  }

  // 3 — thumbnail
  onStep(3);
  await wait(800);
  let thumb;
  try {
    thumb = await resizeImage(original, { maxDim: settings.thumbSize, mime: "image/webp", quality: 78 });
  } catch (e) {
    throw new PipelineError(3, e instanceof Error ? e.message : "Thumbnail generation failed.");
  }

  // 4 — store
  onStep(4);
  await wait(700);
  try {
    await putBlob(rec.id, "processed", resized.blob);
    await putBlob(rec.id, "thumb", thumb.blob);
  } catch {
    throw new PipelineError(4, "Could not write results to local storage (quota exceeded?).");
  }
  await wait(300);

  return {
    processed: {
      width: resized.width,
      height: resized.height,
      size: resized.blob.size,
      mime: resized.blob.type || mime,
    },
    thumb: {
      width: thumb.width,
      height: thumb.height,
      size: thumb.blob.size,
      mime: thumb.blob.type || "image/webp",
    },
  };
}
