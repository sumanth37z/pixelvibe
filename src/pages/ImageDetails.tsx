
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Image as ImageIcon,
  RefreshCw,
  Workflow,
} from "lucide-react";

import { EmptyState } from "../components/EmptyState";
import { Button, Card, CardHeader, Skeleton, StatusBadge } from "../components/ui";
import { formatDateTime, formatBytes, dims } from "../lib/format";
import { navigate, paths } from "../lib/router";
import { getImagesFromAWS, type AWSImage } from "../services/aws";

type Version = "processed" | "thumbnail";

export default function ImageDetails({ id }: { id?: string }) {
  const [image, setImage] = useState<AWSImage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState<Version>("processed");

  const loadImage = useCallback(async () => {
    if (!id) {
      setError("Image ID is missing.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const images = await getImagesFromAWS();
      const found = images.find((item) => item.imageId === id);

      if (!found) {
        setImage(null);
        setError("This image was not found in AWS.");
      } else {
        setImage(found);
        setError("");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load image details.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadImage();
  }, [loadImage]);

  const downloadImage = (url: string | null, fileName: string) => {
    if (!url) return;

    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-[520px] rounded-xl lg:col-span-2" />
        <Skeleton className="h-[520px] rounded-xl" />
      </div>
    );
  }

  if (!image) {
    return (
      <EmptyState
        title="Image not found"
        description={error || "This image could not be loaded from AWS."}
        actions={
          <>
            <Button onClick={() => void loadImage()}>
              <RefreshCw className="size-4" />
              Retry
            </Button>
            <Button variant="primary" onClick={() => navigate(paths.gallery)}>
              <ArrowLeft className="size-4" />
              Back to gallery
            </Button>
          </>
        }
      />
    );
  }

  const status =
    image.status === "uploading" ? "pending" : image.status;

  const activeUrl =
    version === "processed"
      ? image.processedUrl
      : image.thumbnailUrl;

  const meta: [string, string][] = [
    ["File name", image.fileName],
    ["Image ID", image.imageId],
    ["Status", image.status],
    ["Original S3 key", image.originalKey || "—"],
    ["Processed S3 key", image.processedKey || "—"],
    ["Thumbnail S3 key", image.thumbnailKey || "—"],
    [
      "Dimensions",
      image.width && image.height
        ? dims(image.width, image.height)
        : "Not available",
    ],
    [
      "Uploaded",
      image.createdAt
        ? formatDateTime(new Date(image.createdAt).getTime())
        : "—",
    ],
    [
      "Processed",
      image.processedAt
        ? formatDateTime(new Date(image.processedAt).getTime())
        : "Not processed yet",
    ],
  ];

  return (
    <>
      <button
        onClick={() => navigate(paths.gallery)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"
      >
        <ArrowLeft className="size-4" />
        Gallery
      </button>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="truncate text-xl font-semibold text-fg sm:text-2xl">
              {image.fileName}
            </h1>
            <StatusBadge status={status} />
          </div>

          <p className="mt-1 text-sm text-muted">
            {image.width && image.height
              ? dims(image.width, image.height)
              : "Dimensions unavailable"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void loadImage()}>
            <RefreshCw className="size-4" />
            Refresh
          </Button>

          <Button
            onClick={() => navigate(paths.processing(image.imageId))}
          >
            <Workflow className="size-4" />
            View pipeline
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line p-3">
              <Button
                size="sm"
                variant={version === "processed" ? "primary" : "secondary"}
                onClick={() => setVersion("processed")}
              >
                Processed
              </Button>

              <Button
                size="sm"
                variant={version === "thumbnail" ? "primary" : "secondary"}
                onClick={() => setVersion("thumbnail")}
              >
                Thumbnail
              </Button>
            </div>

            <div className="flex min-h-[350px] items-center justify-center bg-surface-2 p-4">
              {activeUrl ? (
                <img
                  src={activeUrl}
                  alt={image.fileName}
                  className="max-h-[520px] max-w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-center text-muted">
                  <ImageIcon className="size-12" />
                  <p className="text-sm">
                    {image.status === "completed"
                      ? "Image URL unavailable"
                      : "Waiting for image processing"}
                  </p>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Available versions"
              description="Images generated and stored by your AWS pipeline"
            />

            <div className="divide-y divide-line">
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="text-sm font-medium text-fg">Original</p>
                  <p className="text-xs text-subtle">
                    {image.originalKey || "Original S3 object"}
                  </p>
                </div>
                <span className="text-xs text-muted">Stored in S3</span>
              </div>

              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="text-sm font-medium text-fg">Processed</p>
                  <p className="text-xs text-subtle">
                    {image.processedKey || "Not available"}
                  </p>
                </div>
                <span className="text-xs text-muted">
                  {image.processedUrl ? "Available" : "Pending"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="text-sm font-medium text-fg">Thumbnail</p>
                  <p className="text-xs text-subtle">
                    {image.thumbnailKey || "Not available"}
                  </p>
                </div>
                <span className="text-xs text-muted">
                  {image.thumbnailUrl ? "Available" : "Pending"}
                </span>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Download"
              description="Download generated image versions"
            />

            <div className="space-y-2 p-4">
              <Button
                variant="primary"
                className="w-full justify-between"
                disabled={!image.processedUrl}
                onClick={() =>
                  downloadImage(
                    image.processedUrl,
                    `processed-${image.fileName}`,
                  )
                }
              >
                <span className="flex items-center gap-2">
                  <Download className="size-4" />
                  Processed image
                </span>
                <ExternalLink className="size-3.5" />
              </Button>

              <Button
                variant="secondary"
                className="w-full justify-between"
                disabled={!image.thumbnailUrl}
                onClick={() =>
                  downloadImage(
                    image.thumbnailUrl,
                    `thumbnail-${image.fileName}`,
                  )
                }
              >
                <span className="flex items-center gap-2">
                  <Download className="size-4" />
                  Thumbnail
                </span>
                <ExternalLink className="size-3.5" />
              </Button>

              <p className="pt-2 text-xs text-subtle">
                Original download will be enabled after adding an
                original-image URL to the AWS API.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Image metadata" />

            <dl className="divide-y divide-line">
              {meta.map(([key, value]) => (
                <div
                  key={key}
                  className="flex items-start justify-between gap-3 px-5 py-3 text-[13px]"
                >
                  <dt className="shrink-0 text-subtle">{key}</dt>
                  <dd
                    className={`min-w-0 break-all text-right text-fg ${
                      key.includes("key") || key === "Image ID"
                        ? "font-mono text-xs"
                        : ""
                    }`}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
