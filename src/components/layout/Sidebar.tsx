import { Aperture, GalleryHorizontalEnd, LayoutDashboard, Settings, UploadCloud, Workflow, X, type LucideIcon } from "lucide-react";
import { navigate, type RouteName } from "../../lib/router";
import { formatBytes } from "../../lib/format";
import { useStore } from "../../store/AppStore";
import { cn } from "../../utils/cn";
import { ProgressBar } from "../ui";

interface NavItem {
  id: RouteName;
  label: string;
  path: string;
  icon: LucideIcon;
}

const WORKSPACE: NavItem[] = [
  { id: "dashboard", label: "Dashboard", path: "/", icon: LayoutDashboard },
  { id: "upload", label: "Upload", path: "/upload", icon: UploadCloud },
  { id: "gallery", label: "Gallery", path: "/gallery", icon: GalleryHorizontalEnd },
  { id: "processing", label: "Processing", path: "/processing", icon: Workflow },
];
const SYSTEM: NavItem[] = [{ id: "settings", label: "Settings", path: "/settings", icon: Settings }];

export function Sidebar({
  active,
  collapsed,
  mobileOpen,
  onCloseMobile,
}: {
  active: RouteName;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { images, settings } = useStore();
  const activeJobs = images.filter((i) => i.status === "pending" || i.status === "processing").length;
  const used = images.reduce((s, i) => s + i.size + (i.processed?.size ?? 0) + (i.thumb?.size ?? 0), 0);
  const quota = settings.quotaMB * 1024 * 1024;
  const pct = Math.min(100, (used / quota) * 100);
  const current = active === "image" ? "gallery" : active;

  const badge = (id: RouteName) => {
    if (id === "gallery" && images.length) return images.length;
    if (id === "processing" && activeJobs) return activeJobs;
    return null;
  };

  const renderItem = (item: NavItem) => {
    const isActive = current === item.id;
    const b = badge(item.id);
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        title={collapsed ? item.label : undefined}
        onClick={() => {
          navigate(item.path);
          onCloseMobile();
        }}
        className={cn(
          "group relative flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-sm transition-colors",
          collapsed && "lg:justify-center lg:px-0",
          isActive ? "bg-raised text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
        )}
      >
        {isActive && <span className="absolute left-0 top-2 h-5 w-0.5 rounded-full bg-fg" />}
        <Icon className="size-[18px] shrink-0" />
        <span className={cn("flex-1 truncate text-left", collapsed && "lg:hidden")}>{item.label}</span>
        {b !== null && (
          <span
            className={cn(
              "rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted ring-1 ring-inset ring-line",
              item.id === "processing" && "bg-info/10 text-info ring-info/25",
              collapsed && "lg:absolute lg:right-1 lg:top-0.5 lg:px-1 lg:py-0 lg:text-[9px]",
            )}
          >
            {b}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-30 animate-fade-in bg-black/60 backdrop-blur-sm lg:hidden" onClick={onCloseMobile} />}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-all duration-300 ease-out",
          "lg:static lg:z-auto lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-[68px]" : "lg:w-64",
        )}
      >
        <div className={cn("flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4", collapsed && "lg:justify-center lg:px-0")}>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-fg text-bg">
            <Aperture className="size-[18px]" strokeWidth={2.25} />
          </div>
          <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
            <p className="text-sm font-semibold leading-tight tracking-tight text-fg">PixelFlow</p>
            <p className="truncate text-[11px] leading-tight text-subtle">Serverless Image Pipeline</p>
          </div>
          <button onClick={onCloseMobile} className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden" aria-label="Close menu">
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          <div className="space-y-0.5">
            <p className={cn("mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-subtle", collapsed && "lg:hidden")}>Workspace</p>
            {WORKSPACE.map(renderItem)}
          </div>
          <div className="space-y-0.5">
            <p className={cn("mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-subtle", collapsed && "lg:hidden")}>System</p>
            {SYSTEM.map(renderItem)}
          </div>
        </nav>

        <div className={cn("space-y-3 border-t border-line p-3", collapsed && "lg:hidden")}>
          <div className="rounded-lg border border-line bg-surface-2/60 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Local storage</span>
              <span className="tabular-nums text-fg">{pct.toFixed(pct < 10 ? 1 : 0)}%</span>
            </div>
            <ProgressBar value={pct} className="mt-2" tone={pct > 85 ? "bad" : "fg"} />
            <p className="mt-2 text-[11px] text-subtle">
              {formatBytes(used)} of {settings.quotaMB} MB (demo quota)
            </p>
          </div>
          <div className="flex items-center gap-2 px-1 text-[11px] text-subtle">
            <span className="size-1.5 rounded-full bg-warn" />
            Frontend prototype · no backend
          </div>
        </div>
      </aside>
    </>
  );
}
