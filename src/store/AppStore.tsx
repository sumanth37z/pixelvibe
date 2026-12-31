/**
 * Application store: image records + settings + activity log.
 *
 *  - Metadata  -> localStorage   (later: database / KV)
 *  - Binaries  -> IndexedDB      (later: R2 object storage)
 *  - Processing-> in-browser queue (later: Cloudflare Queues + Workers)
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { clearAllBlobs, deleteBlobs, putBlob } from "../lib/blobStore";
import { baseName, extFromMime, formatBytes, uid } from "../lib/format";
import { ACCEPTED_MIME, readDimensions } from "../lib/imageOps";
import { SAMPLE_SPECS, renderSample } from "../lib/sampleData";
import { PipelineError, STEPS, runPipeline } from "../services/pipeline";
import { DEFAULT_SETTINGS, type ActivityEvent, type ActivityKind, type ImageRecord, type Settings } from "../types";
import { useToast } from "../components/Toasts";

const LS_IMAGES = "vtu.images";
const LS_ACTIVITY = "vtu.activity";
const LS_SETTINGS = "vtu.settings";
const LS_SEEDED = "vtu.seeded";
const CONCURRENCY = 2;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — non-fatal for a demo */
  }
}

export function validateFile(file: File, settings: Settings): string | null {
  const type = file.type || "";
  if (!ACCEPTED_MIME.includes(type) || !settings.formats.includes(type)) {
    return `Unsupported format${type ? ` (${type.replace("image/", "").toUpperCase()})` : ""}. Allowed: ${settings.formats
      .map((m) => extFromMime(m).toUpperCase())
      .join(", ")}.`;
  }
  if (file.size === 0) return "The file is empty.";
  if (file.size > settings.maxUploadMB * 1024 * 1024) {
    return `File is ${formatBytes(file.size)} — larger than the ${settings.maxUploadMB} MB limit.`;
  }
  return null;
}

interface Store {
  ready: boolean;
  images: ImageRecord[];
  activity: ActivityEvent[];
  settings: Settings;
  query: string;
  setQuery: (q: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  saveUpload: (file: File) => Promise<ImageRecord>;
  deleteImage: (id: string) => Promise<void>;
  processImage: (id: string) => void;
  processMany: (ids: string[]) => void;
  loadSamples: () => Promise<void>;
  clearAll: () => Promise<void>;
  seeding: boolean;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStore must be used inside AppProvider");
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [ready, setReady] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [images, setImagesState] = useState<ImageRecord[]>([]);
  const [activity, setActivityState] = useState<ActivityEvent[]>([]);
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(LS_SETTINGS, {}) }));
  const [query, setQuery] = useState("");

  const imagesRef = useRef<ImageRecord[]>([]);
  const activityRef = useRef<ActivityEvent[]>([]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const queueRef = useRef<string[]>([]);
  const activeRef = useRef(0);
  const hydrated = useRef(false);

  const setImages = (fn: (p: ImageRecord[]) => ImageRecord[]) => {
    imagesRef.current = fn(imagesRef.current);
    setImagesState(imagesRef.current);
  };
  const patch = (id: string, p: Partial<ImageRecord> | ((r: ImageRecord) => Partial<ImageRecord>)) =>
    setImages((list) => list.map((r) => (r.id === id ? { ...r, ...(typeof p === "function" ? p(r) : p) } : r)));

  const addActivity = (kind: ActivityKind, message: string, imageId?: string, ts = Date.now()) => {
    activityRef.current = [{ id: uid(), ts, kind, message, imageId }, ...activityRef.current]
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 120);
    setActivityState(activityRef.current);
  };

  /* ---------- persistence ---------- */
  useEffect(() => {
    if (hydrated.current) write(LS_IMAGES, images);
  }, [images]);
  useEffect(() => {
    if (hydrated.current) write(LS_ACTIVITY, activity);
  }, [activity]);
  useEffect(() => {
    write(LS_SETTINGS, settings);
    document.documentElement.classList.toggle("light", settings.theme === "light");
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
  }, [settings]);

  /* ---------- processing queue ---------- */
  function pump() {
    while (activeRef.current < CONCURRENCY && queueRef.current.length) {
      const id = queueRef.current.shift()!;
      const rec = imagesRef.current.find((i) => i.id === id);
      if (!rec) continue;
      activeRef.current++;
      void run(rec).finally(() => {
        activeRef.current--;
        pump();
      });
    }
  }

  async function run(rec: ImageRecord) {
    patch(rec.id, { status: "processing", step: 0, error: undefined, failedStep: undefined });
    addActivity("processing", `Started processing ${rec.name}`, rec.id);
    let current = 0;
    try {
      const res = await runPipeline(rec, settingsRef.current, (step) => {
        current = step;
        patch(rec.id, { step });
      });
      if (!imagesRef.current.some((i) => i.id === rec.id)) {
        await deleteBlobs(rec.id); // removed while it was processing
        return;
      }
      patch(rec.id, (r) => ({
        status: "completed",
        step: STEPS.length,
        processed: res.processed,
        thumb: res.thumb,
        processedAt: Date.now(),
        rev: r.rev + 1,
        error: undefined,
        failedStep: undefined,
      }));
      addActivity("completed", `Finished ${rec.name} → ${res.processed.width}×${res.processed.height}`, rec.id);
    } catch (e) {
      if (!imagesRef.current.some((i) => i.id === rec.id)) return;
      const step = e instanceof PipelineError ? e.step : current;
      const message = e instanceof Error ? e.message : "Unknown processing error";
      patch(rec.id, { status: "failed", failedStep: step, step, error: message });
      addActivity("failed", `Processing failed for ${rec.name}`, rec.id);
      toast.error("Processing failed", `${rec.name}: ${message}`);
    }
  }

  function processImage(id: string) {
    const rec = imagesRef.current.find((i) => i.id === id);
    if (!rec) return;
    if (rec.status === "processing" || queueRef.current.includes(id)) return;
    patch(id, (r) => ({
      status: "pending",
      step: 0,
      error: undefined,
      failedStep: undefined,
      processed: undefined,
      thumb: undefined,
      rev: r.rev + 1,
    }));
    queueRef.current.push(id);
    pump();
  }

  function processMany(ids: string[]) {
    ids.forEach(processImage);
  }

  /* ---------- actions ---------- */
  async function saveUpload(file: File): Promise<ImageRecord> {
    let size: { width: number; height: number };
    try {
      size = await readDimensions(file);
    } catch {
      throw new Error("The file could not be read as an image.");
    }
    const id = uid();
    await putBlob(id, "original", file);
    const rec: ImageRecord = {
      id,
      name: file.name,
      mime: file.type,
      size: file.size,
      width: size.width,
      height: size.height,
      uploadedAt: Date.now(),
      status: "pending",
      step: 0,
      rev: 0,
    };
    setImages((p) => [rec, ...p]);
    addActivity("upload", `Uploaded ${file.name} (${formatBytes(file.size)})`, id);
    if (settingsRef.current.autoProcess) processImage(id);
    return rec;
  }

  async function deleteImage(id: string) {
    const rec = imagesRef.current.find((i) => i.id === id);
    queueRef.current = queueRef.current.filter((q) => q !== id);
    setImages((p) => p.filter((i) => i.id !== id));
    await deleteBlobs(id);
    if (rec) addActivity("delete", `Deleted ${rec.name}`);
  }

  async function loadSamples() {
    setSeeding(true);
    try {
      localStorage.setItem(LS_SEEDED, "1");
      const now = Date.now();
      for (const spec of SAMPLE_SPECS) {
        const blob = await renderSample(spec);
        const id = uid();
        await putBlob(id, "original", blob);
        const mime = blob.type || "image/png";
        const uploadedAt = now - spec.hoursAgo * 3600_000;
        const name = mime === spec.mime ? spec.name : `${baseName(spec.name)}.${extFromMime(mime)}`;
        let rec: ImageRecord = {
          id,
          name,
          mime,
          size: blob.size,
          width: spec.width,
          height: spec.height,
          uploadedAt,
          status: "pending",
          step: 0,
          rev: 0,
          sample: true,
        };
        addActivity("upload", `Uploaded ${name} (${formatBytes(blob.size)})`, id, uploadedAt);
        if (spec.outcome === "completed") {
          const res = await runPipeline(rec, settingsRef.current, () => {}, { instant: true });
          rec = {
            ...rec,
            status: "completed",
            step: STEPS.length,
            processed: res.processed,
            thumb: res.thumb,
            processedAt: uploadedAt + 7000,
            rev: 1,
          };
          addActivity("completed", `Finished ${name} → ${res.processed.width}×${res.processed.height}`, id, uploadedAt + 7000);
        } else if (spec.outcome === "failed") {
          rec = {
            ...rec,
            status: "failed",
            step: 2,
            failedStep: 2,
            error: "Sample failure: simulated worker timeout while resizing. Use Retry to process it.",
          };
          addActivity("failed", `Processing failed for ${name}`, id, uploadedAt + 5000);
        }
        setImages((p) => [rec, ...p].sort((a, b) => b.uploadedAt - a.uploadedAt));
      }
    } finally {
      setSeeding(false);
    }
  }

  async function clearAll() {
    queueRef.current = [];
    localStorage.setItem(LS_SEEDED, "1");
    setImages(() => []);
    activityRef.current = [];
    setActivityState([]);
    await clearAllBlobs();
  }

  /* ---------- hydration ---------- */
  useEffect(() => {
    if (hydrated.current) return; // run once, even under StrictMode
    (async () => {
      const started = Date.now();
      let stored = read<ImageRecord[]>(LS_IMAGES, []);
      activityRef.current = read<ActivityEvent[]>(LS_ACTIVITY, []);
      setActivityState(activityRef.current);
      // Jobs interrupted by a page refresh are re-queued.
      const interrupted: string[] = [];
      stored = stored.map((r) => {
        if (r.status === "processing") {
          interrupted.push(r.id);
          return { ...r, status: "pending" as const, step: 0 };
        }
        return r;
      });
      imagesRef.current = stored;
      setImagesState(stored);
      hydrated.current = true;
      if (!localStorage.getItem(LS_SEEDED) && stored.length === 0) {
        try {
          await loadSamples();
        } catch {
          toast.error("Could not generate sample data", "Your browser may not support IndexedDB or Canvas here.");
        }
      }
      const wait = 450 - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      setReady(true);
      interrupted.forEach(processImage);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value: Store = {
    ready,
    images,
    activity,
    settings,
    query,
    setQuery,
    updateSettings: (p) => setSettings((s) => ({ ...s, ...p })),
    saveUpload,
    deleteImage,
    processImage,
    processMany,
    loadSamples,
    clearAll,
    seeding,
  };

  const memo = useMemo(() => value, [ready, images, activity, settings, query, seeding]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={memo}>{children}</Ctx.Provider>;
}
