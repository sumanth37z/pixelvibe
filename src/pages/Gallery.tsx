
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Download,
  Eye,
  HardDrive,
  Image as ImageIcon,
  RefreshCw,
  Search,
  SearchX,
  UploadCloud,
  X,
  ArrowUpDown,
  Trash2,
} from "lucide-react";

import { EmptyState } from "../components/EmptyState";
import { Button, PageHeader, Skeleton, StatusBadge } from "../components/ui";
import { formatDate } from "../lib/format";
import { navigate, paths } from "../lib/router";
import {
  getImagesFromAWS,
  deleteImageFromAWS,
  type AWSImage,
} from "../services/aws";

type Filter = "all" | "completed" | "processing" | "pending" | "failed";
type Sort = "newest" | "oldest" | "name-asc" | "name-desc";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "completed", label: "Completed" },
  { id: "processing", label: "Processing" },
  { id: "pending", label: "Pending" },
  { id: "failed", label: "Failed" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "name-asc", label: "Name (A–Z)" },
  { id: "name-desc", label: "Name (Z–A)" },
];

function getStatus(status: AWSImage["status"]): Filter {
  if (status === "uploading") return "pending";
  return status;
}

function formatImageDate(date: string) {
  const timestamp = new Date(date).getTime();
  return Number.isNaN(timestamp) ? "Date unavailable" : formatDate(timestamp);
}

export default function Gallery() {
  const [images, setImages] = useState<AWSImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");

  const loadImages = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    try {
      const result = await getImagesFromAWS();
      setImages(result);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load AWS images"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadImages();

    const interval = window.setInterval(() => {
      void loadImages(true);
    }, 5000);

    return () => window.clearInterval(interval);
  }, [loadImages]);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: images.length,
      completed: 0,
      processing: 0,
      pending: 0,
      failed: 0,
    };

    images.forEach((image) => {
      result[getStatus(image.status)]++;
    });

    return result;
  }, [images]);

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();

    const filtered = images.filter((image) => {
      const matchesName = image.fileName.toLowerCase().includes(search);
      const matchesStatus =
        filter === "all" || getStatus(image.status) === filter;

      return matchesName && matchesStatus;
    });

    return filtered.sort((a, b) => {
      switch (sort) {
        case "oldest":
          return (
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
          );
        case "name-asc":
          return a.fileName.localeCompare(b.fileName);
        case "name-desc":
          return b.fileName.localeCompare(a.fileName);
        default:
          return (
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
          );
      }
    });
  }, [images, query, filter, sort]);

  const downloadImage = (image: AWSImage) => {
    if (!image.processedUrl) return;

    const link = document.createElement("a");
    link.href = image.processedUrl;
    link.download = image.fileName;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const previewImage = (image: AWSImage) => {
    const url = image.processedUrl || image.thumbnailUrl;

    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  // Delete image from AWS S3 and DynamoDB
  const handleDelete = async (image: AWSImage) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${image.fileName}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(image.imageId);
    setDeleteError("");

    try {
      await deleteImageFromAWS(image.imageId);

      setImages((current) =>
        current.filter((item) => item.imageId !== image.imageId)
      );
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete image"
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Gallery"
        description="Browse images stored and processed in your AWS S3 pipeline."
        actions={
          <div className="flex gap-2">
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

            <Button
              variant="primary"
              onClick={() => navigate(paths.upload)}
            >
              <UploadCloud className="size-4" />
              Upload images
            </Button>
          </div>
        }
      />

      {deleteError && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
          <span>{deleteError}</span>
          <button onClick={() => setDeleteError("")} title="Dismiss">
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              onClick={() => setFilter(item.id)}
              className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] transition-colors ${
                filter === item.id
                  ? "border-line-strong bg-raised font-medium text-fg"
                  : "border-transparent text-muted hover:bg-surface-2"
              }`}
            >
              {item.label}
              <span className="rounded bg-surface-2 px-1.5 text-[11px]">
                {counts[item.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by filename"
              className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-8 text-sm outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="relative">
            <ArrowUpDown className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-9 w-full appearance-none rounded-lg border border-line bg-surface pl-9 pr-8 text-sm sm:w-44"
            >
              {SORTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-line bg-surface"
            >
              <Skeleton className="aspect-[4/3] rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <EmptyState
          title="Could not load AWS images"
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
          title="Your gallery is empty"
          description="Upload an image to AWS S3 to see it here."
          actions={
            <Button
              variant="primary"
              onClick={() => navigate(paths.upload)}
            >
              <UploadCloud className="size-4" />
              Upload images
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No matching images"
          description="Try another search term or status filter."
          actions={
            <Button
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              <SearchX className="size-4" />
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          <p className="mb-3 text-xs text-subtle">
            Showing {visible.length} of {images.length} AWS images
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((image) => {
              const imageUrl =
                image.thumbnailUrl || image.processedUrl;

              const status = getStatus(image.status);
              const isDeleting = deletingId === image.imageId;

              return (
                <article
                  key={image.imageId}
                  className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-xl"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={image.fileName}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="flex size-full flex-col items-center justify-center gap-2 text-subtle">
                        <ImageIcon className="size-9" />
                        <span className="text-xs">
                          {status === "completed"
                            ? "Image preview unavailable"
                            : "Waiting for processing"}
                        </span>
                      </div>
                    )}

                    <div className="absolute left-2.5 top-2.5">
                      <StatusBadge
                        status={status}
                        className="bg-surface/90 backdrop-blur"
                      />
                    </div>

                    {image.processedUrl && (
                      <button
                        onClick={() => previewImage(image)}
                        className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all hover:bg-black/40 hover:opacity-100"
                      >
                        <span className="flex items-center gap-2 rounded-full bg-black/70 px-3 py-2 text-xs text-white">
                          <Eye className="size-4" />
                          Preview
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <h3
                      className="truncate text-sm font-medium text-fg"
                      title={image.fileName}
                    >
                      {image.fileName}
                    </h3>

                    <div className="mt-2 space-y-1 text-xs text-subtle">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="size-3.5" />
                        {formatImageDate(image.createdAt)}
                      </p>

                      <p className="flex items-center gap-1.5">
                        <HardDrive className="size-3.5" />
                        {image.width && image.height
                          ? `${image.width} × ${image.height}`
                          : "Dimensions unavailable"}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={!image.processedUrl || isDeleting}
                        onClick={() => previewImage(image)}
                      >
                        <Eye className="size-3.5" />
                        View
                      </Button>

                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={isDeleting}
                        onClick={() =>
                          navigate(paths.image(image.imageId))
                        }
                      >
                        Details
                      </Button>

                      <Button
                        size="icon-sm"
                        variant="secondary"
                        disabled={!image.processedUrl || isDeleting}
                        onClick={() => downloadImage(image)}
                        title="Download processed image"
                      >
                        <Download className="size-3.5" />
                      </Button>

                      <Button
                        size="icon-sm"
                        variant="secondary"
                        disabled={deletingId !== null}
                        onClick={() => void handleDelete(image)}
                        title="Delete image"
                      >
                        {isDeleting ? (
                          <RefreshCw className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5 text-red-500" />
                        )}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
