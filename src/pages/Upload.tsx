
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileImage,
  FolderOpen,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useToast } from "../components/Toasts";
import {
  Button,
  Card,
  CardHeader,
  PageHeader,
  ProgressBar,
  Toggle,
} from "../components/ui";
import { dims, extFromMime, formatBytes, uid } from "../lib/format";
import { navigate, paths } from "../lib/router";
import { validateFile, useStore } from "../store/AppStore";
import { STEPS } from "../services/pipeline";
import { uploadImageToAWS } from "../services/aws";
import { cn } from "../utils/cn";

type ItemState = "ready" | "uploading" | "done" | "error";

interface Item {
  id: string;
  file: File;
  previewUrl: string;
  state: ItemState;
  progress: number;
  error?: string;
  recordId?: string;
  dimensions?: { width: number; height: number };
}

export default function Upload() {
  const { settings, updateSettings } = useStore();
  const toast = useToast();

  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    };
  }, []);

  const update = (id: string, patch: Partial<Item>) => {
    setItems((p) =>
      p.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    );
  };

  const addFiles = useCallback(
    (list: FileList | File[]) => {
      const files = Array.from(list);
      if (!files.length) return;

      const next: Item[] = [];
      let rejected = 0;

      for (const file of files) {
        const error = validateFile(file, settings);

        if (error) rejected++;

        const item: Item = {
          id: uid(),
          file,
          previewUrl: URL.createObjectURL(file),
          state: error ? "error" : "ready",
          progress: 0,
          error: error ?? undefined,
        };

        next.push(item);

        if (!error) {
          const img = new Image();

          img.onload = () => {
            update(item.id, {
              dimensions: {
                width: img.naturalWidth,
                height: img.naturalHeight,
              },
            });
          };

          img.src = item.previewUrl;
        }
      }

      setItems((p) => [...p, ...next]);

      if (rejected) {
        toast.error(
          `${rejected} file${rejected > 1 ? "s" : ""} rejected`,
          "Check the file format and maximum upload size.",
        );
      } else {
        toast.info(
          `${files.length} image${files.length > 1 ? "s" : ""} added`,
          "Ready to upload to AWS.",
        );
      }
    },
    [settings, toast],
  );

  const remove = (id: string) => {
    setItems((p) => {
      const item = p.find((i) => i.id === id);

      if (item) {
        URL.revokeObjectURL(item.previewUrl);
      }

      return p.filter((i) => i.id !== id);
    });
  };

  const clearFinished = () => {
    setItems((p) => {
      p.filter((i) => i.state !== "uploading").forEach((i) => {
        URL.revokeObjectURL(i.previewUrl);
      });

      return p.filter((i) => i.state === "uploading");
    });
  };

  // Upload files directly to AWS S3
  const uploadAll = async () => {
    const queue = itemsRef.current.filter(
      (i) => i.state === "ready",
    );

    if (!queue.length || busy) return;

    setBusy(true);

    let ok = 0;
    let failed = 0;

    await Promise.all(
      queue.map(async (item) => {
        update(item.id, {
          state: "uploading",
          progress: 0,
        });

        try {
          const imageId = await uploadImageToAWS(
            item.file,
            (progress) => {
              update(item.id, { progress });
            },
          );

          update(item.id, {
            state: "done",
            progress: 100,
            recordId: imageId,
          });

          ok++;
        } catch (error) {
          update(item.id, {
            state: "error",
            error:
              error instanceof Error
                ? error.message
                : "Upload failed",
          });

          failed++;
        }
      }),
    );

    setBusy(false);

    if (ok > 0) {
      toast.success(
        `${ok} image${ok > 1 ? "s" : ""} uploaded`,
        "Uploaded to AWS S3. Image processing starts automatically.",
      );
    }

    if (failed > 0) {
      toast.error(
        `${failed} upload${failed > 1 ? "s" : ""} failed`,
        "Check the error shown below each file.",
      );
    }
  };

  const ready = items.filter((i) => i.state === "ready").length;
  const done = items.filter((i) => i.state === "done").length;

  const totalSize = items
    .filter((i) => i.state === "ready")
    .reduce((s, i) => s + i.file.size, 0);

  const accept = settings.formats.join(",");

  return (
    <>
      <PageHeader
        title="Upload images"
        description="Upload images directly to AWS S3. Automatic processing starts after upload."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              if (
                !e.currentTarget.contains(
                  e.relatedTarget as Node,
                )
              ) {
                setDragging(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={cn(
              "relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-all duration-200",
              dragging
                ? "scale-[1.01] border-fg bg-surface-2"
                : "border-line-strong bg-surface hover:border-muted/60",
            )}
          >
            <div
              className={cn(
                "flex size-14 items-center justify-center rounded-2xl border border-line-strong bg-surface-2 transition-transform duration-200",
                dragging && "-translate-y-1 scale-110",
              )}
            >
              <UploadCloud className="size-6 text-fg" />
            </div>

            <h3 className="mt-4 text-base font-semibold text-fg">
              {dragging
                ? "Drop to add images"
                : "Drag & drop images here"}
            </h3>

            <p className="mt-1 text-sm text-muted">
              or browse your device — multiple files supported
            </p>

            <Button
              variant="primary"
              className="mt-5"
              onClick={() => inputRef.current?.click()}
            >
              <FolderOpen className="size-4" />
              Browse files
            </Button>

            <p className="mt-4 text-xs text-subtle">
              {settings.formats
                .map((m) => extFromMime(m).toUpperCase())
                .join(", ")}
              {settings.formats.includes("image/jpeg")
                ? ", JPEG"
                : ""}{" "}
              · up to {settings.maxUploadMB} MB each
            </p>

            <input
              ref={inputRef}
              type="file"
              multiple
              accept={accept}
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  addFiles(e.target.files);
                }

                e.target.value = "";
              }}
            />
          </div>

          {/* Selected files */}
          {items.length > 0 && (
            <Card className="animate-slide-up">
              <CardHeader
                title={`Selected files (${items.length})`}
                description={
                  ready
                    ? `${ready} ready · ${formatBytes(totalSize)} total`
                    : done
                      ? `${done} uploaded`
                      : "Nothing ready to upload"
                }
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFinished}
                    disabled={busy && ready === 0}
                  >
                    <Trash2 className="size-3.5" />
                    Clear
                  </Button>
                }
              />

              <ul className="divide-y divide-line">
                {items.map((it) => (
                  <li
                    key={it.id}
                    className="animate-fade-in px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="size-12 shrink-0 overflow-hidden rounded-lg border border-line bg-surface-2">
                        <img
                          src={it.previewUrl}
                          alt=""
                          className="size-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-fg">
                          {it.file.name}
                        </p>

                        <p className="mt-0.5 text-xs text-subtle">
                          {formatBytes(it.file.size)}
                          {it.dimensions &&
                            ` · ${dims(
                              it.dimensions.width,
                              it.dimensions.height,
                            )}`}
                          {it.file.type &&
                            ` · ${extFromMime(
                              it.file.type,
                            ).toUpperCase()}`}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {it.state === "ready" && (
                          <span className="hidden text-xs text-muted sm:inline">
                            Ready
                          </span>
                        )}

                        {it.state === "uploading" && (
                          <span className="flex items-center gap-1.5 text-xs tabular-nums text-info">
                            <Loader2 className="size-3.5 animate-spin" />
                            {Math.round(it.progress)}%
                          </span>
                        )}

                        {it.state === "done" && (
                          <span className="flex items-center gap-1.5 text-xs text-ok">
                            <CheckCircle2 className="size-4" />
                            <span className="hidden sm:inline">
                              Uploaded
                            </span>
                          </span>
                        )}

                        {it.state === "error" && (
                          <span className="flex items-center gap-1.5 text-xs text-bad">
                            <AlertCircle className="size-4" />
                            <span className="hidden sm:inline">
                              Failed
                            </span>
                          </span>
                        )}

                        {it.state !== "uploading" && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => remove(it.id)}
                            aria-label={`Remove ${it.file.name}`}
                          >
                            <X className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {it.state === "uploading" && (
                      <ProgressBar
                        value={it.progress}
                        tone="info"
                        className="mt-3"
                      />
                    )}

                    {it.state === "done" && (
                      <ProgressBar
                        value={100}
                        tone="ok"
                        className="mt-3"
                      />
                    )}

                    {it.state === "error" && it.error && (
                      <p className="mt-2.5 rounded-lg border border-bad/20 bg-bad/5 px-3 py-2 text-xs text-bad">
                        {it.error}
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-subtle">
                  Files upload directly to AWS S3 using secure
                  pre-signed URLs.
                </p>

                <div className="flex gap-2">
                  {done > 0 && ready === 0 && (
                    <Button
                      onClick={() => navigate(paths.gallery)}
                    >
                      Open gallery
                      <ArrowRight className="size-4" />
                    </Button>
                  )}

                  <Button
                    variant="primary"
                    disabled={ready === 0 || busy}
                    onClick={() => void uploadAll()}
                  >
                    {busy ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <UploadCloud className="size-4" />
                    )}

                    {busy
                      ? "Uploading…"
                      : ready
                        ? `Upload ${ready} file${ready === 1 ? "" : "s"}`
                        : "Upload"}
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Side info */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Upload rules"
              description="Configured in Settings"
            />

            <dl className="divide-y divide-line text-sm">
              <div className="flex items-center justify-between px-5 py-3">
                <dt className="text-muted">Formats</dt>
                <dd className="flex gap-1.5">
                  {settings.formats.map((m) => (
                    <span
                      key={m}
                      className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium uppercase text-fg"
                    >
                      {extFromMime(m)}
                    </span>
                  ))}
                </dd>
              </div>

              <div className="flex items-center justify-between px-5 py-3">
                <dt className="text-muted">Max file size</dt>
                <dd className="font-medium text-fg">
                  {settings.maxUploadMB} MB
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 px-5 py-3">
                <dt className="text-muted">Auto-process</dt>
                <dd>
                  <Toggle
                    label="Auto-process uploads"
                    checked={settings.autoProcess}
                    onChange={(v) =>
                      updateSettings({ autoProcess: v })
                    }
                  />
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader
              icon={FileImage}
              title="What happens next"
              description="Pipeline stages after upload"
            />

            <ol className="space-y-3.5 p-5">
              {STEPS.map((s, i) => (
                <li key={s.id} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-2 text-[11px] font-medium text-muted">
                    {i + 1}
                  </span>

                  <div>
                    <p className="text-[13px] font-medium text-fg">
                      {s.label}
                    </p>
                    <p className="text-xs leading-snug text-subtle">
                      {s.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
