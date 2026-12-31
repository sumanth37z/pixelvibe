export type Status = "pending" | "processing" | "completed" | "failed";
export type BlobKind = "original" | "processed" | "thumb";

export interface VariantInfo {
  width: number;
  height: number;
  size: number;
  mime: string;
}

/**
 * Metadata record for one image. This is the shape that would later be
 * stored in a database (e.g. Cloudflare D1 / KV) — the binary data lives
 * separately in the blob store (later: R2).
 */
export interface ImageRecord {
  id: string;
  name: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  uploadedAt: number;
  status: Status;
  /** Index of the step currently running; equals STEPS.length when finished. */
  step: number;
  failedStep?: number;
  error?: string;
  processedAt?: number;
  processed?: VariantInfo;
  thumb?: VariantInfo;
  sample?: boolean;
  /** Bumped whenever binary variants change, used to bust image caches. */
  rev: number;
}

export type ActivityKind = "upload" | "processing" | "completed" | "failed" | "delete" | "info";

export interface ActivityEvent {
  id: string;
  ts: number;
  kind: ActivityKind;
  message: string;
  imageId?: string;
}

export type OutputFormat = "original" | "webp" | "jpeg" | "png";
export type Speed = "fast" | "normal" | "slow";

export interface Settings {
  theme: "dark" | "light";
  autoProcess: boolean;
  maxDimension: number;
  outputFormat: OutputFormat;
  quality: number;
  thumbSize: number;
  maxUploadMB: number;
  formats: string[]; // allowed MIME types
  simulateFailures: boolean;
  speed: Speed;
  quotaMB: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  autoProcess: true,
  maxDimension: 1280,
  outputFormat: "original",
  quality: 82,
  thumbSize: 256,
  maxUploadMB: 10,
  formats: ["image/jpeg", "image/png", "image/webp"],
  simulateFailures: false,
  speed: "normal",
  quotaMB: 100,
};
