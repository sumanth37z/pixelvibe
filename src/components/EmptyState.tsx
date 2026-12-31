import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export function EmptyIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 160" fill="none" className={cn("h-36 w-auto", className)} aria-hidden="true">
      {/* cloud outline */}
      <path
        d="M62 74a22 22 0 0 1 14-39 30 30 0 0 1 56-6 26 26 0 0 1 36 22 20 20 0 0 1-2 40H70a18 18 0 0 1-8-17Z"
        stroke="var(--line-strong)"
        strokeWidth="1.5"
        strokeDasharray="4 5"
        fill="none"
      />
      {/* back frame */}
      <g transform="rotate(-8 92 108)">
        <rect x="52" y="68" width="76" height="58" rx="8" fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth="1.5" />
        <circle cx="70" cy="86" r="5" fill="var(--raised)" />
        <path d="M56 118l20-18 14 12 12-9 22 15" stroke="var(--line-strong)" strokeWidth="1.5" strokeLinejoin="round" />
      </g>
      {/* front frame */}
      <g transform="rotate(5 150 104)">
        <rect x="106" y="62" width="88" height="68" rx="9" fill="var(--surface)" stroke="var(--muted)" strokeWidth="1.5" />
        <circle cx="128" cy="83" r="7" fill="var(--raised)" stroke="var(--line-strong)" strokeWidth="1.5" />
        <path d="M110 122l26-24 17 15 15-12 22 18" stroke="var(--muted)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        <rect x="106" y="62" width="88" height="68" rx="9" stroke="var(--fg)" strokeOpacity="0.06" strokeWidth="6" />
      </g>
      {/* upload badge */}
      <circle cx="190" cy="52" r="15" fill="var(--fg)" />
      <path d="M190 59V46m0 0-6 6m6-6 6 6" stroke="var(--bg)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {/* sparkles */}
      <path d="M40 48v10M35 53h10" stroke="var(--line-strong)" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M214 108v8M210 112h8" stroke="var(--line-strong)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyState({
  title,
  description,
  actions,
  compact,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface/50 px-6 text-center animate-fade-in",
        compact ? "py-10" : "py-16",
        className,
      )}
    >
      <EmptyIllustration className={compact ? "h-28" : "h-36"} />
      <h3 className="mt-4 text-base font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>}
      {actions && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}
