import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Route } from "../../lib/router";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("vtu.sidebar") === "1");
  const [mobileOpen, setMobileOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    localStorage.setItem("vtu.sidebar", collapsed ? "1" : "0");
  }, [collapsed]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    setMobileOpen(false);
  }, [route.name, route.id]);

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-fg">
      <Sidebar active={route.name} collapsed={collapsed} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          active={route.name}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <main ref={mainRef} className="flex-1 overflow-y-auto">
          <div key={route.name + (route.id ?? "")} className="mx-auto w-full max-w-7xl animate-slide-up p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
