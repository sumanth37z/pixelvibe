import { useToast } from "../components/Toasts";
import { downloadBlob } from "./blobStore";
import { baseName, extFromMime } from "./format";
import type { BlobKind, ImageRecord } from "../types";

export function variantFileName(rec: ImageRecord, kind: BlobKind): string {
  if (kind === "original") return rec.name;
  const info = kind === "processed" ? rec.processed : rec.thumb;
  const ext = extFromMime(info?.mime ?? rec.mime);
  return `${baseName(rec.name)}-${kind === "processed" ? "processed" : "thumb"}.${ext}`;
}

export function useDownload() {
  const toast = useToast();
  return async (rec: ImageRecord, kind: BlobKind = "original") => {
    try {
      const ok = await downloadBlob(rec.id, kind, variantFileName(rec, kind));
      if (ok) toast.success("Download started", variantFileName(rec, kind));
      else toast.error("File not available", "This version has not been generated yet.");
    } catch {
      toast.error("Download failed", "Could not read the file from local storage.");
    }
  };
}
