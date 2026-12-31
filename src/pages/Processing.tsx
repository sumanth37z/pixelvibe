
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CircleDashed,
  ExternalLink,
  ImageDown,
  Loader2,
  RefreshCw,
  UploadCloud,
  Workflow,
  Zap,
} from "lucide-react";

import { EmptyState } from "../components/EmptyState";
import {
  Button,
  Card,
  CardHeader,
  PageHeader,
  ProgressBar,
  Skeleton,
  StatusBadge,
} from "../components/ui";
import { formatDate, timeAgo } from "../lib/format";
import { navigate, paths, useRoute } from "../lib/router";
import { getImagesFromAWS, type AWSImage } from "../services/aws";
import { cn } from "../utils/cn";

type DisplayStatus = "pending" | "processing" | "completed" | "failed";

const STEPS = [
  {
    id: "upload",
    label: "Image uploaded to Amazon S3",
    description: "The original image is stored in the originals/ location.",
  },
  {
    id: "event",
    label: "S3 event notification",
    description: "Amazon S3 sends an ObjectCreated event to AWS Lambda.",
  },
  {
    id: "lambda",
    label: "AWS Lambda image processing",
    description: "Python and Pillow resize the uploaded image.",
  },
  {
    id: "outputs",
    label: "Processed image and thumbnail",
    description: "Generated image versions are saved in S3.",
  },
  {
    id: "metadata",
    label: "DynamoDB metadata update",
    description: "Image processing status and details are updated.",
  },
];

function getStatus(status: AWSImage["status"]): DisplayStatus {
  if (status === "uploading") return "pending";
  return status;
}

function progressOf(status: DisplayStatus) {
  switch (status) {
    case "pending":
      return 20;
    case "processing":
      return 60;
    case "completed":
      return 100;
    case "failed":
      return 60;
  }
}

function getStepState(
  index: number,
  status: DisplayStatus,
): "done" | "active" | "failed" | "idle" {
  if (status === "completed") return "done";

  if (status === "pending") {
    return index === 0 ? "done" : "idle";
  }

  if (status === "processing") {
    if (index < 2) return "done";
    if (index === 2) return "active";
    return "idle";
  }

  if (status === "failed") {
    if (index < 2) return "done";
    if (index === 2) return "failed";
    return "idle";
  }

  return "idle";
}

function formatImageDate(value: string | null) {
  if (!value) return "—";

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? "—" : formatDate(timestamp);
}

function StepIcon({
  state,
}: {
  state: "done" | "active" | "failed" | "idle";
}) {
  const base =
    "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border";

  if (state === "done") {
    return (
      <span className={cn(base, "border-ok/40 bg-ok/15 text-ok")}>
        <Check className="size-4" />
      </span>
    );
  }

  if (state === "active") {
    return (
      <span className={cn(base, "border-info/50 bg-info/15 text-info")}>
        <Loader2 className="size-4 animate-spin" />
      </span>
    );
  }

  if (state === "failed") {
    return (
      <span className={cn(base, "border-bad/40 bg-bad/15 text-bad")}>
        <AlertTriangle className="size-4" />
      </span>
    );
  }

  return (
    <span className={cn(base, "border-line-strong bg-surface-2 text-subtle")}>
      <CircleDashed className="size-4" />
    </span>
  );
}

export default function Processing() {
  const route = useRoute();

  const [images, setImages] = useState<AWSImage[]>([]);
  const [selectedId, setSelectedId] = useState<string | undefined>(route.id);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadImages = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    try {
      const result = await getImagesFromAWS();
      setImages(result);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load AWS processing status.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (route.id) setSelectedId(route.id);
  }, [route.id]);

  useEffect(() => {
    void loadImages();

    const interval = window.setInterval(() => {
      void loadImages(true);
    }, 5000);

    return () => window.clearInterval(interval);
  }, [loadImages]);

  const sorted = useMemo(() => {
    const order: Record<DisplayStatus, number> = {
      processing: 0,
      pending: 1,
      failed: 2,
      completed: 3,
    };

    return [...images].sort((a, b) => {
      const statusDifference =
        order[getStatus(a.status)] - order[getStatus(b.status)];

      if (statusDifference !== 0) return statusDifference;

      return new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime();
    });
  }, [images]);

  const selected =
    images.find((image) => image.imageId === selectedId) ?? sorted[0];

  const counts = {
    pending: images.filter((image) => getStatus(image.status) === "pending")
      .length,
    processing: images.filter(
      (image) => getStatus(image.status) === "processing",
    ).length,
    completed: images.filter(
      (image) => getStatus(image.status) === "completed",
    ).length,
    failed: images.filter((image) => getStatus(image.status) === "failed")
      .length,
  };

  const stages = [
    {
      label: "Uploads",
      icon: UploadCloud,
      value: images.length,
      sub: "stored",
    },
    {
      label: "Pending",
      icon: Workflow,
      value: counts.pending,
      sub: "waiting",
    },
    {
      label: "Lambda",
      icon: Zap,
      value: counts.processing,
      sub: "processing",
    },
    {
      label: "Completed",
      icon: ImageDown,
      value: counts.completed,
      sub: "processed",
    },
  ];

  return (
    <>
      <PageHeader
        title="Processing"
        description="Monitor your real AWS S3 and Lambda image processing pipeline."
        actions={
          <Button
            variant="secondary"
            onClick={() => void loadImages(true)}
            disabled={refreshing}
          >
            <RefreshCw
              className={`size-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 items-stretch gap-3 md:grid-cols-4">
        {stages.map((stage, index) => {
          const Icon = stage.icon;

          return (
            <div key={stage.label} className="relative">
              <div className="flex h-full items-center gap-3 rounded-xl border border-line bg-surface p-4">
                <div
                  className={cn(
                    "flex size-9 items-center justify-center rounded-lg bg-surface-2 text-muted",
                    stage.label === "Lambda" &&
                      stage.value > 0 &&
                      "bg-info/10 text-info",
                  )}
                >
                  <Icon className="size-4" />
                </div>

                <div>
                  <p className="text-xs text-subtle">{stage.label}</p>
                  <p className="text-lg font-semibold leading-tight tabular-nums text-fg">
                    {stage.value}{" "}
                    <span className="text-xs font-normal text-subtle">
                      {stage.sub}
                    </span>
                  </p>
                </div>
              </div>

              {index < stages.length - 1 && (
                <ArrowRight className="absolute -right-[13px] top-1/2 z-10 hidden size-3.5 -translate-y-1/2 text-subtle md:block" />
              )}
            </div>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-[520px] rounded-xl lg:col-span-4" />
          <Skeleton className="h-[520px] rounded-xl lg:col-span-8" />
        </div>
      ) : error ? (
        <EmptyState
          title="Could not load AWS processing status"
          description={error}
          actions={
            <Button onClick={() => void loadImages(true)}>
              <RefreshCw className="size-4" />
              Try again
            </Button>
          }
        />
      ) : images.length === 0 ? (
        <EmptyState
          title="Nothing to process"
          description="Upload an image to S3 and its processing status will appear here."
          actions={
            <Button
              variant="primary"
              onClick={() => navigate(paths.upload)}
            >
              Upload images
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-4">
            <CardHeader
              title="AWS jobs"
              description={`${images.length} image${images.length === 1 ? "" : "s"} in the pipeline`}
            />

            <ul className="max-h-[260px] divide-y divide-line overflow-y-auto lg:max-h-[640px]">
              {sorted.map((image) => {
                const status = getStatus(image.status);
                const active = selected?.imageId === image.imageId;

                return (
                  <li key={image.imageId}>
                    <button
                      onClick={() => setSelectedId(image.imageId)}
                      className={cn(
                        "relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60",
                        active && "bg-surface-2",
                      )}
                    >
                      {active && (
                        <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-fg" />
                      )}

                      {image.thumbnailUrl || image.processedUrl ? (
                        <img
                          src={image.thumbnailUrl || image.processedUrl || ""}
                          alt=""
                          className="size-10 shrink-0 rounded-md border border-line object-cover"
                        />
                      ) : (
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2">
                          <ImageDown className="size-4 text-subtle" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-fg">
                          {image.fileName}
                        </p>

                        <ProgressBar
                          value={progressOf(status)}
                          tone={
                            status === "failed"
                              ? "bad"
                              : status === "completed"
                                ? "ok"
                                : "info"
                          }
                          className="mt-2 h-1"
                        />
                      </div>

                      <StatusBadge status={status} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          {selected && (
            <Card className="lg:col-span-8">
              <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="truncate text-base font-semibold text-fg">
                      {selected.fileName}
                    </h2>
                    <StatusBadge status={getStatus(selected.status)} />
                  </div>

                  <p className="mt-1 text-xs text-subtle">
                    Uploaded{" "}
                    {selected.createdAt
                      ? timeAgo(new Date(selected.createdAt).getTime())
                      : "—"}
                    {selected.processedAt &&
                      ` · processed ${timeAgo(
                        new Date(selected.processedAt).getTime(),
                      )}`}
                  </p>
                </div>

                <Button
                  size="sm"
                  onClick={() => navigate(paths.image(selected.imageId))}
                >
                  <ExternalLink className="size-3.5" />
                  Details
                </Button>
              </div>

              <div className="p-5">
                <div className="mb-5">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="text-muted">Pipeline progress</span>
                    <span className="tabular-nums text-fg">
                      {progressOf(getStatus(selected.status))}%
                    </span>
                  </div>

                  <ProgressBar
                    value={progressOf(getStatus(selected.status))}
                    tone={
                      selected.status === "failed"
                        ? "bad"
                        : selected.status === "completed"
                          ? "ok"
                          : "info"
                    }
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="overflow-hidden rounded-xl border border-line bg-surface-2/40">
                    <div className="flex aspect-[4/3] items-center justify-center">
                      {selected.processedUrl || selected.thumbnailUrl ? (
                        <img
                          src={
                            selected.processedUrl ||
                            selected.thumbnailUrl ||
                            ""
                          }
                          alt={selected.fileName}
                          className="size-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-xs text-subtle">
                          <ImageDown className="size-8" />
                          Image processing pending
                        </div>
                      )}
                    </div>
                    <div className="border-t border-line px-3 py-2.5">
                      <p className="text-xs font-medium text-fg">
                        Processed image
                      </p>
                      <p className="truncate text-[11px] text-subtle">
                        {selected.processedKey || "Not generated yet"}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-line bg-surface-2/40">
                    <div className="flex aspect-[4/3] items-center justify-center">
                      {selected.thumbnailUrl ? (
                        <img
                          src={selected.thumbnailUrl}
                          alt={`${selected.fileName} thumbnail`}
                          className="size-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-xs text-subtle">
                          <ImageDown className="size-8" />
                          Thumbnail pending
                        </div>
                      )}
                    </div>
                    <div className="border-t border-line px-3 py-2.5">
                      <p className="text-xs font-medium text-fg">
                        Thumbnail
                      </p>
                      <p className="truncate text-[11px] text-subtle">
                        {selected.thumbnailKey || "Not generated yet"}
                      </p>
                    </div>
                  </div>
                </div>

                <h3 className="mb-4 mt-7 text-sm font-semibold text-fg">
                  AWS workflow steps
                </h3>

                <ol>
                  {STEPS.map((step, index) => {
                    const state = getStepState(
                      index,
                      getStatus(selected.status),
                    );

                    const label = {
                      done: "Completed",
                      active: "Running",
                      failed: "Failed",
                      idle: "Waiting",
                    }[state];

                    const labelClass = {
                      done: "text-ok",
                      active: "text-info",
                      failed: "text-bad",
                      idle: "text-subtle",
                    }[state];

                    return (
                      <li
                        key={step.id}
                        className="relative flex gap-4 pb-6 last:pb-0"
                      >
                        {index < STEPS.length - 1 && (
                          <span
                            className={cn(
                              "absolute left-4 top-8 h-[calc(100%-2rem)] w-px -translate-x-1/2",
                              state === "done" ? "bg-ok/40" : "bg-line",
                            )}
                          />
                        )}

                        <StepIcon state={state} />

                        <div className="min-w-0 flex-1 pt-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-fg">
                              {step.label}
                            </p>
                            <span
                              className={cn(
                                "text-xs font-medium",
                                labelClass,
                              )}
                            >
                              {label}
                            </span>
                          </div>

                          <p className="mt-0.5 text-[13px] leading-snug text-subtle">
                            {step.description}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {selected.status === "failed" && (
                  <div className="mt-5 flex gap-3 rounded-xl border border-bad/25 bg-bad/5 p-4">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" />
                    <div>
                      <p className="text-sm font-medium text-bad">
                        Image processing failed
                      </p>
                      <p className="mt-1 text-[13px] text-muted">
                        Check the AWS Lambda CloudWatch logs for the
                        processing error.
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-7 rounded-xl border border-line bg-surface-2/40 p-4">
                  <h3 className="mb-3 text-sm font-semibold text-fg">
                    Image information
                  </h3>

                  <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <p className="text-subtle">Image ID</p>
                      <p className="mt-1 break-all font-mono text-fg">
                        {selected.imageId}
                      </p>
                    </div>

                    <div>
                      <p className="text-subtle">Dimensions</p>
                      <p className="mt-1 text-fg">
                        {selected.width && selected.height
                          ? `${selected.width} × ${selected.height}`
                          : "Not available"}
                      </p>
                    </div>

                    <div>
                      <p className="text-subtle">Original S3 key</p>
                      <p className="mt-1 break-all font-mono text-fg">
                        {selected.originalKey || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-subtle">Processed S3 key</p>
                      <p className="mt-1 break-all font-mono text-fg">
                        {selected.processedKey || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-subtle">Uploaded</p>
                      <p className="mt-1 text-fg">
                        {formatImageDate(selected.createdAt)}
                      </p>
                    </div>

                    <div>
                      <p className="text-subtle">Processed</p>
                      <p className="mt-1 text-fg">
                        {formatImageDate(selected.processedAt)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
