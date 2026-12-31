import { useEffect, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { dims, formatBytes, formatDate } from "../lib/format";
import { navigate, paths } from "../lib/router";
import { useDownload } from "../lib/useDownload";
import type { BlobKind, ImageRecord } from "../types";
import { cn } from "../utils/cn";
import { Modal, ModalCloseButton } from "./Modal";
import { StoredImage } from "./StoredImage";
import { Button, StatusBadge } from "./ui";

export function ImagePreviewModal({ record, onClose }: { record: ImageRecord | null; onClose: () => void }) {
  const [tab, setTab] = useState<BlobKind>("original");
  const download = useDownload();

  useEffect(() => {
    if (record) setTab("original");
  }, [record?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!record) return null;
  const tabs: { id: BlobKind; label: string; available: boolean }[] = [
    { id: "original", label: "Original", available: true },
    { id: "processed", label: "Processed", available: !!record.processed },
  ];
  const info = tab === "processed" ? record.processed : undefined;

  return (
    <Modal open onClose={onClose} className="max-w-5xl" label={`Preview ${record.name}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-fg">{record.name}</p>
          <p className="mt-0.5 text-xs text-subtle">
            {formatDate(record.uploadedAt)} · {record.sample ? "Sample image" : "Local upload"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={record.status} className="hidden sm:inline-flex" />
          <ModalCloseButton onClose={onClose} />
        </div>
      </div>

      <div className="checker relative flex min-h-[240px] flex-1 items-center justify-center overflow-hidden">
        <StoredImage
          key={tab}
          id={record.id}
          kind={tab}
          rev={record.rev}
          alt={record.name}
          fit="contain"
          className="h-[min(60vh,560px)] w-full bg-transparent"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-line bg-surface-2 p-0.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                disabled={!t.available}
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:opacity-40",
                  tab === t.id ? "bg-raised text-fg" : "text-muted hover:text-fg",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">
            {tab === "original"
              ? `${dims(record.width, record.height)} · ${formatBytes(record.size)}`
              : `${dims(info?.width, info?.height)} · ${formatBytes(info?.size ?? 0)}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => {
              onClose();
              navigate(paths.image(record.id));
            }}
          >
            <ExternalLink className="size-3.5" /> Full details
          </Button>
          <Button size="sm" variant="primary" onClick={() => download(record, tab)}>
            <Download className="size-3.5" /> Download
          </Button>
        </div>
      </div>
    </Modal>
  );
}
