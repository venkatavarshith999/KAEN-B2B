"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type NavGroup = { title: string; items: [string, string][] };

const NAV_GROUPS: NavGroup[] = [
  { title: "MAIN", items: [["/", "Dashboard"]] },
  {
    title: "NEGOTIATIONS",
    items: [
      ["/new", "New Negotiation"],
      ["/history", "History"],
    ],
  },
  { title: "INTELLIGENCE", items: [["/platform/market", "Market Intelligence"]] },
  {
    title: "OPERATIONS",
    items: [
      ["/platform/guardrails", "Guardrail Monitor"],
      ["/platform/mediator", "Mediator Agent"],
      ["/platform/timeline", "Decision Timeline"],
      ["/platform/health", "Deal Health"],
    ],
  },
  { title: "ANALYTICS", items: [["/analytics", "Analytics"]] },
  {
    title: "PLATFORM",
    items: [
      ["/platform/architecture", "AI Architecture"],
      ["/platform/infrastructure", "Microservices"],
      ["/platform/providers", "AI Providers"],
      ["/platform/security", "Security"],
      ["/platform/cicd", "CI/CD"],
      ["/platform/admin", "Admin Console"],
    ],
  },
  { title: "SETTINGS", items: [["/platform/profile", "Profile / Settings"]] },
];

type Health = { provider: string; model?: string; status: string };
type Session = { role: string; user_id: number; org_id: number };

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [h, setH] = useState<Health | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<Session>("/api/auth/session")
      .then((s) => {
        setSession(s);
        return api<Health>("/api/ai/health");
      })
      .then(setH)
      .catch(() => {
        // Only redirect if session failed
        api<Session>("/api/auth/session")
          .then(setSession)
          .catch(() => router.replace("/login"));
        setH({ provider: "unknown", status: "unavailable" });
      });
  }, [router]);

  // Close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [path]);

  // Close drawer on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // Trap focus in drawer on mobile
  useEffect(() => {
    if (drawerOpen && drawerRef.current) {
      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      focusable[0]?.focus();
    }
  }, [drawerOpen]);

  const handleLogout = () => {
    api("/api/auth/logout", { method: "POST" }).finally(() => router.replace("/login"));
  };

  const Sidebar = ({ mobile = false }: { mobile?: boolean }) => (
    <div
      ref={mobile ? drawerRef : undefined}
      className={`flex flex-col h-full ${mobile ? "w-72 max-w-[85vw]" : "w-64"}`}
    >
      <div className="p-4 border-b border-line">
        <div className="font-mono text-xl tracking-[0.3em] text-kaen">KAEN</div>
        <p className="text-[10px] text-mute font-mono mt-0.5 uppercase tracking-wider">
          Autonomous B2B Procurement
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-4" aria-label="Primary navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="text-[9px] px-2 mb-1 text-mute font-mono tracking-widest uppercase">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map(([href, label]) => {
                const isActive = path === href || (href !== "/" && path.startsWith(href));
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2 px-3 py-2 rounded text-xs transition-colors font-mono min-h-[36px] ${
                      isActive
                        ? "bg-black text-kaen border border-kaen/40 font-bold"
                        : "text-mute hover:text-white hover:bg-black/40"
                    }`}
                  >
                    {isActive && <span className="w-1 h-1 rounded-full bg-kaen flex-shrink-0" />}
                    {label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* AI Provider status */}
      <div className="p-3 border-t border-line">
        <div className="card bg-black/60 border-line p-3">
          <div className="text-[9px] text-mute font-mono tracking-widest uppercase mb-1">AI PROVIDER</div>
          <div className="text-xs font-mono font-bold text-white">{h ? h.provider.toUpperCase() : "…"}</div>
          {h?.model && (
            <div className="text-[10px] text-mute font-mono mt-0.5 truncate">{h.model}</div>
          )}
          <div
            className={`text-[10px] mt-1 font-mono ${
              h?.status === "connected" ? "text-kaen" : "text-amber-400"
            }`}
          >
            {h ? `● ${h.status.toUpperCase()}` : "● …"}
          </div>
        </div>

        {session && (
          <div className="mt-2 text-[10px] text-mute font-mono px-1">
            <span className="text-kaen font-bold">{session.role}</span> · Org #{session.org_id}
          </div>
        )}

        <button
          className="mt-2 text-xs text-mute hover:text-white font-mono block w-full text-left px-2 py-2 rounded hover:bg-black/40 transition-colors min-h-[36px]"
          onClick={handleLogout}
        >
          ← Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink text-neutral-100 flex flex-col md:flex-row">
      {/* Mobile header bar */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-line bg-panel shrink-0">
        <div className="font-mono text-base tracking-[0.3em] text-kaen">KAEN</div>
        <button
          className="flex items-center gap-1.5 px-3 py-2 rounded border border-line text-mute hover:text-white hover:border-kaen transition-colors font-mono text-xs min-w-[44px] min-h-[44px] justify-center"
          aria-expanded={drawerOpen}
          aria-controls="mobile-drawer"
          aria-label="Toggle navigation menu"
          onClick={() => setDrawerOpen(!drawerOpen)}
        >
          <span className="text-base leading-none">{drawerOpen ? "✕" : "☰"}</span>
          <span className="sr-only">Menu</span>
        </button>
      </header>

      {/* Mobile overlay */}
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <div
        id="mobile-drawer"
        role="dialog"
        aria-label="Navigation menu"
        aria-modal="true"
        className={`md:hidden fixed top-0 left-0 h-full z-50 bg-panel border-r border-line transition-transform duration-300 ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-line">
          <div className="font-mono text-base tracking-[0.3em] text-kaen">KAEN</div>
          <button
            className="text-mute hover:text-white p-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto h-[calc(100%-60px)]">
          <Sidebar mobile />
        </div>
      </div>

      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex md:flex-col w-64 border-r border-line bg-panel shrink-0 min-h-screen overflow-y-auto"
        aria-label="Primary"
      >
        <Sidebar />
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0 overflow-x-hidden">
        <div className="p-4 md:p-6 lg:p-8 min-h-screen">{children}</div>
      </main>
    </div>
  );
}
