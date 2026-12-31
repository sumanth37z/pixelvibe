import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CheckCircle2, Clock, Loader2, XCircle, type LucideIcon } from "lucide-react";
import { cn } from "../utils/cn";
import type { Status } from "../types";

/* ---------- Button ---------- */
type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "icon" | "icon-sm";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-fg text-bg hover:bg-fg/85 font-medium",
  secondary: "bg-surface-2 text-fg border border-line-strong hover:bg-raised font-medium",
  ghost: "text-muted hover:bg-surface-2 hover:text-fg",
  danger: "bg-bad/10 text-bad border border-bad/25 hover:bg-bad/20 font-medium",
};
const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-9 px-3.5 text-sm gap-2",
  icon: "size-9",
  "icon-sm": "size-8",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "secondary", size = "md", className, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    />
  );
}

/* ---------- Card ---------- */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-xl border border-line bg-surface", className)}>{children}</div>;
}

export function CardHeader({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted">
            <Icon className="size-4" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-fg">{title}</h3>
          {description && <p className="mt-0.5 text-[13px] text-subtle">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Status ---------- */
export const STATUS_META: Record<
  Status,
  { label: string; icon: LucideIcon; text: string; bg: string; ring: string; dot: string }
> = {
  completed: { label: "Completed", icon: CheckCircle2, text: "text-ok", bg: "bg-ok/10", ring: "ring-ok/25", dot: "bg-ok" },
  processing: { label: "Processing", icon: Loader2, text: "text-info", bg: "bg-info/10", ring: "ring-info/25", dot: "bg-info" },
  pending: { label: "Pending", icon: Clock, text: "text-warn", bg: "bg-warn/10", ring: "ring-warn/25", dot: "bg-warn" },
  failed: { label: "Failed", icon: XCircle, text: "text-bad", bg: "bg-bad/10", ring: "ring-bad/25", dot: "bg-bad" },
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const m = STATUS_META[status];
  const Icon = m.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        m.text,
        m.bg,
        m.ring,
        className,
      )}
    >
      <Icon className={cn("size-3", status === "processing" && "animate-spin")} />
      {m.label}
    </span>
  );
}

/* ---------- Misc ---------- */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-md", className)} />;
}

export function ProgressBar({
  value,
  tone = "fg",
  className,
}: {
  value: number;
  tone?: "fg" | "ok" | "info" | "bad";
  className?: string;
}) {
  const colors = { fg: "bg-fg", ok: "bg-ok", info: "bg-info", bad: "bg-bad" };
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-raised", className)}>
      <div
        className={cn("h-full rounded-full transition-[width] duration-300 ease-out", colors[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-40",
        checked ? "border-fg bg-fg" : "border-line-strong bg-raised",
      )}
    >
      <span
        className={cn(
          "inline-block size-4 rounded-full shadow transition-transform duration-200",
          checked ? "translate-x-[22px] bg-bg" : "translate-x-[3px] bg-muted",
        )}
      />
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-line-strong bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-subtle">
      {children}
    </kbd>
  );
}
