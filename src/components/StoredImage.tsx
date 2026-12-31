import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { getBlobUrl } from "../lib/blobStore";
import type { BlobKind } from "../types";
import { cn } from "../utils/cn";

/** Renders an image stored in the local blob store, with a skeleton while loading. */
export function StoredImage({
  id,
  kind,
  rev = 0,
  alt,
  fit = "cover",
  className,
}: {
  id: string;
  kind: BlobKind;
  rev?: number;
  alt: string;
  fit?: "cover" | "contain";
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "loaded" | "missing">("loading");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let alive = true;
    setState("loading");
    setShown(false);
    getBlobUrl(id, kind)
      .then((u) => {
        if (!alive) return;
        setUrl(u);
        setState(u ? "loaded" : "missing");
      })
      .catch(() => alive && setState("missing"));
    return () => {
      alive = false;
    };
  }, [id, kind, rev]);

  return (
    <div className={cn("relative overflow-hidden bg-surface-2", className)}>
      {state === "loading" || (state === "loaded" && !shown) ? <div className="skeleton absolute inset-0" /> : null}
      {state === "missing" && (
        <div className="absolute inset-0 flex items-center justify-center text-subtle">
          <ImageOff className="size-5" />
        </div>
      )}
      {state === "loaded" && url && (
        <img
          src={url}
          alt={alt}
          draggable={false}
          onLoad={() => setShown(true)}
          className={cn(
            "absolute inset-0 size-full transition-opacity duration-300",
            fit === "cover" ? "object-cover" : "object-contain",
            shown ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}
