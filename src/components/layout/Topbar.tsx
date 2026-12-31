import { ChevronRight, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, UploadCloud, X } from "lucide-react";
import { navigate, type RouteName } from "../../lib/router";
import { useStore } from "../../store/AppStore";
import { cn } from "../../utils/cn";
import { Button } from "../ui";

const TITLES: Record<RouteName, string> = {
  dashboard: "Dashboard",
  upload: "Upload",
  gallery: "Gallery",
  processing: "Processing",
  image: "Image details",
  settings: "Settings",
};

export function Topbar({
  active,
  collapsed,
  onToggleCollapse,
  onOpenMobile,
}: {
  active: RouteName;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
}) {
  const { images, query, setQuery, settings, updateSettings } = useStore();
  const running = images.filter((i) => i.status === "processing").length;
  const queued = images.filter((i) => i.status === "pending").length;
  const light = settings.theme === "light";

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-bg/80 px-3 backdrop-blur-md sm:gap-3 sm:px-5">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMobile} aria-label="Open menu">
        <Menu className="size-[18px]" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="hidden lg:inline-flex"
        onClick={onToggleCollapse}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
      </Button>

      <nav className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
        <span className="text-subtle">PixelFlow</span>
        <ChevronRight className="size-3.5 text-subtle" />
        <span className="truncate font-medium text-fg">{TITLES[active]}</span>
      </nav>

      <div className="relative mx-auto w-full max-w-md flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (active !== "gallery") navigate("/gallery");
          }}
          placeholder="Search images…"
          aria-label="Search images"
          className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-8 text-sm text-fg outline-none transition-colors placeholder:text-subtle hover:border-line-strong focus:border-line-strong focus:bg-surface-2"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-subtle hover:text-fg"
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <button
        onClick={() => navigate("/processing")}
        className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg sm:flex"
        title="Open processing page"
      >
        <span className="relative flex size-2">
          {running > 0 && <span className="absolute inline-flex size-full animate-ping rounded-full bg-info opacity-70" />}
          <span className={cn("relative inline-flex size-2 rounded-full", running > 0 ? "bg-info" : queued > 0 ? "bg-warn" : "bg-ok")} />
        </span>
        {running > 0 ? `${running} processing` : queued > 0 ? `${queued} pending` : "Pipeline idle"}
      </button>

      <Button
        variant="ghost"
        size="icon"
        onClick={() => updateSettings({ theme: light ? "dark" : "light" })}
        aria-label="Toggle theme"
        title={light ? "Switch to dark theme" : "Switch to light theme"}
      >
        {light ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
      </Button>

      <Button variant="primary" onClick={() => navigate("/upload")} className="px-3 sm:px-3.5">
        <UploadCloud className="size-4" />
        <span className="hidden sm:inline">Upload</span>
      </Button>
    </header>
  );
}
