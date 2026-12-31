/**
 * Sample demo images, generated procedurally on a canvas so the project has
 * no external image dependencies. These records are flagged `sample: true`
 * in the UI so they are never confused with real uploads.
 */

interface Scene {
  sky: [string, string, string];
  sun?: { x: number; y: number; r: number; color: string };
  layers: string[];
  amp: number;
  freq: number;
  stars?: boolean;
  city?: boolean;
  waves?: boolean;
}

export interface SampleSpec {
  name: string;
  mime: string;
  width: number;
  height: number;
  seed: number;
  hoursAgo: number;
  outcome: "completed" | "failed" | "pending";
  scene: Scene;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawScene(ctx: CanvasRenderingContext2D, w: number, h: number, sc: Scene, seed: number) {
  const rand = rng(seed);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, sc.sky[0]);
  sky.addColorStop(0.55, sc.sky[1]);
  sky.addColorStop(1, sc.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  if (sc.stars) {
    for (let i = 0; i < 260; i++) {
      ctx.globalAlpha = 0.25 + rand() * 0.7;
      ctx.fillStyle = "#ffffff";
      const r = (0.4 + rand() * 1.4) * (w / 1600);
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h * 0.6, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (sc.sun) {
    const { x, y, r, color } = sc.sun;
    const cx = x * w;
    const cy = y * h;
    const rr = r * Math.min(w, h);
    const glow = ctx.createRadialGradient(cx, cy, rr * 0.2, cx, cy, rr * 3.2);
    glow.addColorStop(0, color + "aa");
    glow.addColorStop(1, color + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  const n = sc.layers.length;
  sc.layers.forEach((color, i) => {
    const base = h * (0.5 + (i / n) * 0.42);
    const p1 = rand() * 10;
    const p2 = rand() * 10;
    const p3 = rand() * 10;
    const f = sc.freq * (1 + i * 0.25);
    const amp = h * sc.amp * (1 - i * 0.12);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const step = Math.max(4, Math.round(w / 300));
    for (let x = 0; x <= w + step; x += step) {
      const t = (x / w) * Math.PI * 2 * f;
      const y = base + amp * (Math.sin(t + p1) + 0.5 * Math.sin(t * 2.3 + p2) + 0.25 * Math.sin(t * 5.1 + p3));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  });

  if (sc.city) {
    let x = 0;
    while (x < w) {
      const bw = w * (0.03 + rand() * 0.05);
      const bh = h * (0.12 + rand() * 0.38);
      ctx.fillStyle = rand() > 0.5 ? "#0b1020" : "#111a33";
      ctx.fillRect(x, h - bh, bw, bh);
      const cols = Math.max(2, Math.floor(bw / (w * 0.012)));
      const rows = Math.floor(bh / (h * 0.03));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rand() > 0.55) {
            ctx.fillStyle = rand() > 0.3 ? "#fbbf24" : "#7dd3fc";
            ctx.globalAlpha = 0.5 + rand() * 0.5;
            ctx.fillRect(x + (c + 0.35) * (bw / cols), h - bh + r * h * 0.03, bw / cols * 0.4, h * 0.012);
          }
        }
      }
      ctx.globalAlpha = 1;
      x += bw + w * 0.004;
    }
  }

  // subtle vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

export async function renderSample(spec: SampleSpec): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d")!;
  drawScene(ctx, spec.width, spec.height, spec.scene, spec.seed);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), spec.mime, 0.92),
  );
}

export const SAMPLE_SPECS: SampleSpec[] = [
  {
    name: "sunrise-mountains.jpg", mime: "image/jpeg", width: 2400, height: 1600, seed: 11, hoursAgo: 3, outcome: "completed",
    scene: { sky: ["#1e1b4b", "#c2410c", "#fdba74"], sun: { x: 0.68, y: 0.5, r: 0.07, color: "#fde68a" }, layers: ["#7c2d12", "#581c1c", "#3b1530", "#1f0f2e"], amp: 0.08, freq: 1.4 },
  },
  {
    name: "city-night-skyline.png", mime: "image/png", width: 1800, height: 1200, seed: 23, hoursAgo: 9, outcome: "completed",
    scene: { sky: ["#020617", "#1e1b4b", "#4338ca"], sun: { x: 0.78, y: 0.22, r: 0.04, color: "#e0e7ff" }, layers: ["#0f172a"], amp: 0.02, freq: 1, stars: true, city: true },
  },
  {
    name: "product-banner-hero.png", mime: "image/png", width: 2000, height: 900, seed: 31, hoursAgo: 14, outcome: "failed",
    scene: { sky: ["#0f172a", "#134e4a", "#5eead4"], sun: { x: 0.3, y: 0.42, r: 0.09, color: "#ccfbf1" }, layers: ["#0f766e", "#115e59", "#134e4a"], amp: 0.07, freq: 1.1 },
  },
  {
    name: "desert-dunes.webp", mime: "image/webp", width: 2048, height: 1365, seed: 47, hoursAgo: 27, outcome: "completed",
    scene: { sky: ["#7c2d12", "#fb923c", "#fef3c7"], sun: { x: 0.25, y: 0.38, r: 0.06, color: "#fffbeb" }, layers: ["#d97706", "#b45309", "#92400e", "#78350f"], amp: 0.06, freq: 0.9 },
  },
  {
    name: "ocean-moonlight.jpg", mime: "image/jpeg", width: 2560, height: 1707, seed: 59, hoursAgo: 0.2, outcome: "pending",
    scene: { sky: ["#020617", "#0c4a6e", "#0e7490"], sun: { x: 0.55, y: 0.28, r: 0.06, color: "#f1f5f9" }, layers: ["#0e7490", "#155e75", "#164e63", "#083344"], amp: 0.03, freq: 3.2, stars: true, waves: true },
  },
  {
    name: "alpine-lake.jpg", mime: "image/jpeg", width: 2200, height: 1467, seed: 71, hoursAgo: 52, outcome: "completed",
    scene: { sky: ["#1e3a8a", "#60a5fa", "#dbeafe"], sun: { x: 0.8, y: 0.3, r: 0.05, color: "#ffffff" }, layers: ["#64748b", "#475569", "#1e3a5f", "#0f2744"], amp: 0.11, freq: 1.7 },
  },
  {
    name: "aurora-borealis.jpg", mime: "image/jpeg", width: 2400, height: 1350, seed: 83, hoursAgo: 78, outcome: "completed",
    scene: { sky: ["#022c22", "#065f46", "#34d399"], sun: { x: 0.45, y: 0.2, r: 0.05, color: "#a7f3d0" }, layers: ["#064e3b", "#022c22", "#01150f"], amp: 0.09, freq: 1.3, stars: true },
  },
  {
    name: "forest-mist-portrait.jpg", mime: "image/jpeg", width: 1800, height: 2400, seed: 97, hoursAgo: 101, outcome: "completed",
    scene: { sky: ["#334155", "#94a3b8", "#e2e8f0"], sun: { x: 0.5, y: 0.35, r: 0.08, color: "#f8fafc" }, layers: ["#64748b", "#475569", "#334155", "#1e293b", "#0f172a"], amp: 0.06, freq: 1.8 },
  },
  {
    name: "twilight-hills.webp", mime: "image/webp", width: 1920, height: 1080, seed: 109, hoursAgo: 134, outcome: "completed",
    scene: { sky: ["#312e81", "#be185d", "#fda4af"], sun: { x: 0.35, y: 0.55, r: 0.05, color: "#fecdd3" }, layers: ["#9d174d", "#701a4f", "#4a1042", "#2e1065"], amp: 0.07, freq: 1.2 },
  },
];
