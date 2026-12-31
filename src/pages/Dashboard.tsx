
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  FileUp,
  History,
  ImageIcon,
  RefreshCw,
  UploadCloud,
  XCircle,
  Workflow,
  BarChart3,
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import {
  Button,
  Card,
  CardHeader,
  PageHeader,
  Skeleton,
  StatusBadge,
} from "../components/ui";
import { timeAgo } from "../lib/format";
import { navigate, paths } from "../lib/router";
import { getImagesFromAWS, type AWSImage } from "../services/aws";
import { cn } from "../utils/cn";

type DisplayStatus = "pending" | "processing" | "completed" | "failed";

function getDisplayStatus(status: AWSImage["status"]): DisplayStatus {
  return status === "uploading" ? "pending" : status;
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  hint: string;
  icon: typeof ImageIcon;
  tone: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group rounded-xl border border-line bg-surface p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-2/60"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted">{label}</span>
        <span className={cn("flex size-8 items-center justify-center rounded-lg", tone)}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-fg">
        {value}
      </p>
      <p className="mt-1 text-xs text-subtle">{hint}</p>
    </button>
  );
}

export default function Dashboard() {
  const [images, setImages] = useState<AWSImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  const loadImages = useCallback(async () => {
    try {
      const data = await getImagesFromAWS();
      setImages(data);
      setError("");
      setLastUpdated(Date.now());
    } catch (err) {
      console.error("Dashboard loading failed:", err);
      setError("Could not load images from AWS. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadImages();

    const interval = window.setInterval(() => {
      void loadImages();
    }, 5000);

    return () => window.clearInterval(interval);
  }, [loadImages]);

  const stats = useMemo(() => {
    const total = images.length;
    const completed = images.filter((i) => i.status === "completed").length;
    const pending = images.filter((i) => i.status === "uploading").length;
    const processing = images.filter((i) => i.status === "processing").length;
    const failed = images.filter((i) => i.status === "failed").length;

    const finished = completed + failed;
    const rate = finished ? Math.round((completed / finished) * 100) : 0;

    const days = Array.from({ length: 7 }, (_, k) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - k));

      return {
        start: d.getTime(),
        label: d.toLocaleDateString(undefined, { weekday: "short" }),
        count: 0,
      };
    });

    images.forEach((image) => {
      const uploadedAt = new Date(image.createdAt).getTime();

      for (let k = days.length - 1; k >= 0; k--) {
        if (uploadedAt >= days[k].start) {
          days[k].count++;
          break;
        }
      }
    });

    const recent = [...images]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      )
      .slice(0, 6);

    const activity = images
      .flatMap((image) => {
        const events = [
          {
            id: `${image.imageId}-upload`,
            kind: "upload" as const,
            message: `${image.fileName} uploaded to S3`,
            ts: new Date(image.createdAt).getTime(),
          },
        ];

        if (image.processedAt) {
          events.push({
            id: `${image.imageId}-complete`,
            kind: "completed" as const,
            message: `${image.fileName} processing completed`,
            ts: new Date(image.processedAt).getTime(),
          });
        } else if (image.status === "failed") {
          events.push({
            id: `${image.imageId}-failed`,
            kind: "failed" as const,
            message: `${image.fileName} processing failed`,
            ts: new Date(image.createdAt).getTime(),
          });
        }

        return events;
      })
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 12);

    return {
      total,
      completed,
      pending,
      processing,
      failed,
      rate,
      days,
      recent,
      activity,
    };
  }, [images]);

  const maxDay = Math.max(1, ...stats.days.map((d) => d.count));
  const week = stats.days.reduce((sum, day) => sum + day.count, 0);

  if (loading) return <DashboardSkeleton />;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of uploads and automated processing across your AWS image pipeline."
        actions={
          <>
            <Button onClick={() => navigate(paths.processing())}>
              <Workflow className="size-4" /> Pipeline
            </Button>
            <Button variant="primary" onClick={() => navigate(paths.upload)}>
              <UploadCloud className="size-4" /> Upload images
            </Button>
          </>
        }
      />

      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-bad/30 bg-bad/5 p-4">
          <p className="text-sm text-bad">{error}</p>
          <Button size="sm" onClick={() => void loadImages()}>
            <RefreshCw className="size-4" /> Retry
          </Button>
        </div>
      )}

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs text-subtle">
          <Database className="mr-1 inline size-3.5" />
          Live data from AWS
          {lastUpdated && ` · Updated ${timeAgo(lastUpdated)}`}
        </p>
        <Button size="sm" variant="secondary" onClick={() => void loadImages()}>
          <RefreshCw className="size-3.5" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total images"
          value={stats.total}
          hint={`${week} uploaded in the last 7 days`}
          icon={ImageIcon}
          tone="bg-raised text-fg"
          onClick={() => navigate(paths.gallery)}
        />

        <StatCard
          label="Processed"
          value={stats.completed}
          hint={stats.completed + stats.failed ? `${stats.rate}% success rate` : "No finished jobs yet"}
          icon={CheckCircle2}
          tone="bg-ok/10 text-ok"
          onClick={() => navigate("/gallery?status=completed")}
        />

        <StatCard
          label="Pending"
          value={stats.pending + stats.processing}
          hint={
            stats.processing
              ? `${stats.processing} running now`
              : stats.pending
                ? "Waiting in the queue"
                : "Queue is empty"
          }
          icon={Clock}
          tone="bg-warn/10 text-warn"
          onClick={() => navigate(paths.processing())}
        />

        <StatCard
          label="Failed"
          value={stats.failed}
          hint={stats.failed ? "Check processing status" : "No failures"}
          icon={XCircle}
          tone="bg-bad/10 text-bad"
          onClick={() => navigate("/gallery?status=failed")}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            icon={Database}
            title="Pipeline overview"
            description="Images stored and generated by your AWS processing pipeline"
          />

          <div className="p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-line bg-surface-2/40 p-4">
                <p className="text-xs text-muted">Original images</p>
                <p className="mt-2 text-2xl font-semibold text-fg">
                  {stats.total}
                </p>
                <p className="mt-1 text-xs text-subtle">Stored in S3</p>
              </div>

              <div className="rounded-lg border border-line bg-surface-2/40 p-4">
                <p className="text-xs text-muted">Processed images</p>
                <p className="mt-2 text-2xl font-semibold text-info">
                  {images.filter((i) => !!i.processedKey).length}
                </p>
                <p className="mt-1 text-xs text-subtle">Generated variants</p>
              </div>

              <div className="rounded-lg border border-line bg-surface-2/40 p-4">
                <p className="text-xs text-muted">Thumbnails</p>
                <p className="mt-2 text-2xl font-semibold text-ok">
                  {images.filter((i) => !!i.thumbnailKey).length}
                </p>
                <p className="mt-1 text-xs text-subtle">Generated previews</p>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-muted">Processing completion</span>
                <span className="font-medium tabular-nums text-fg">
                  {stats.total ? Math.round((stats.completed / stats.total) * 100) : 0}%
                </span>
              </div>

              <div className="h-2.5 overflow-hidden rounded-full bg-raised">
                <div
                  className="h-full rounded-full bg-ok transition-all duration-700"
                  style={{
                    width: `${stats.total ? (stats.completed / stats.total) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <p className="mt-4 text-xs text-subtle">
              Original images are preserved in S3. Processed images and thumbnails
              are generated automatically by the Lambda function.
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            icon={BarChart3}
            title="Uploads this week"
            description={`${week} image${week === 1 ? "" : "s"} in the last 7 days`}
          />

          <div className="flex h-[212px] items-end gap-2 px-5 pb-5 pt-6">
            {stats.days.map((d, i) => (
              <div
                key={d.start}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
                title={`${d.count} uploads`}
              >
                <span className="text-[11px] tabular-nums text-subtle opacity-0 transition-opacity group-hover:opacity-100">
                  {d.count}
                </span>

                <div className="flex w-full flex-1 items-end">
                  <div
                    className={cn(
                      "w-full rounded-t-md transition-all duration-700 ease-out",
                      i === 6 ? "bg-fg" : "bg-line-strong group-hover:bg-muted"
                    )}
                    style={{
                      height: d.count
                        ? `${Math.max(8, (d.count / maxDay) * 100)}%`
                        : "3px",
                      opacity: d.count ? 1 : 0.5,
                    }}
                  />
                </div>

                <span className={cn("text-[11px]", i === 6 ? "text-fg" : "text-subtle")}>
                  {d.label}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Recent uploads"
            description="Latest images in your AWS S3 library"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate(paths.gallery)}>
                View all <ArrowRight className="size-3.5" />
              </Button>
            }
          />

          {stats.recent.length === 0 ? (
            <div className="p-5">
              <EmptyState
                compact
                title="No images yet"
                description="Upload your first image to see it move through the processing pipeline."
                actions={
                  <Button variant="primary" onClick={() => navigate(paths.upload)}>
                    <UploadCloud className="size-4" /> Upload images
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {stats.recent.map((img) => (
                <li key={img.imageId}>
                  <button
                    onClick={() => navigate(paths.image(img.imageId))}
                    className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-2/60"
                  >
                    {img.thumbnailUrl || img.processedUrl ? (
                      <img
                        src={img.thumbnailUrl || img.processedUrl || ""}
                        alt={img.fileName}
                        className="size-11 shrink-0 rounded-lg border border-line object-cover"
                      />
                    ) : (
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-line bg-raised">
                        <ImageIcon className="size-5 text-muted" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-fg">
                        {img.fileName}
                      </p>
                      <p className="mt-0.5 text-xs text-subtle">
                        {img.width && img.height
                          ? `${img.width} × ${img.height} · `
                          : ""}
                        {timeAgo(new Date(img.createdAt).getTime())}
                      </p>
                    </div>

                    <StatusBadge status={getDisplayStatus(img.status)} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            icon={History}
            title="Processing activity"
            description="Recent events recorded from AWS metadata"
          />

          {stats.activity.length === 0 ? (
            <div className="p-5">
              <EmptyState
                compact
                title="No activity yet"
                description="Uploads and processing events will appear here."
              />
            </div>
          ) : (
            <ol className="relative max-h-[432px] space-y-0 overflow-y-auto p-5">
              {stats.activity.map((ev, i) => {
                const isCompleted = ev.kind === "completed";
                const isFailed = ev.kind === "failed";
                const Icon = isCompleted ? CheckCircle2 : isFailed ? XCircle : FileUp;

                return (
                  <li key={ev.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < stats.activity.length - 1 && (
                      <span className="absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-px bg-line" />
                    )}

                    <span
                      className={cn(
                        "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full ring-4 ring-surface",
                        isCompleted
                          ? "bg-ok/10 text-ok"
                          : isFailed
                            ? "bg-bad/10 text-bad"
                            : "bg-raised text-muted"
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>

                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="break-words text-[13px] leading-snug text-fg">
                        {ev.message}
                      </p>
                      <p className="mt-0.5 text-xs text-subtle">
                        {timeAgo(ev.ts)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-xl" />
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Skeleton className="h-[320px] rounded-xl lg:col-span-3" />
        <Skeleton className="h-[320px] rounded-xl lg:col-span-2" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Skeleton className="h-[400px] rounded-xl lg:col-span-3" />
        <Skeleton className="h-[400px] rounded-xl lg:col-span-2" />
      </div>
    </div>
  );
}
