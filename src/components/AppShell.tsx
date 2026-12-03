"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Inbox,
  Bot,
  Calendar,
  Repeat,
  MessageSquare,
  BarChart3,
  Settings,
  Globe,
  Menu,
  X,
  ShieldCheck,
  RotateCcw,
  Search,
  Bell,
  ChevronLeft,
  ChevronRight,
  Building2,
  Sparkles,
  User,
  Plus,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, group: "Core" },
  { href: "/leads", label: "Lead Inbox", icon: Inbox, group: "Core" },
  { href: "/assistant", label: "AI Lead Assistant", icon: Bot, group: "Core" },
  { href: "/calendar", label: "Appointments", icon: Calendar, group: "Operations" },
  { href: "/followups", label: "Follow-ups", icon: Repeat, group: "Operations" },
  { href: "/communications", label: "Communications", icon: MessageSquare, group: "Operations" },
  { href: "/analytics", label: "Analytics", icon: BarChart3, group: "Intelligence" },
  { href: "/settings", label: "Business Settings", icon: Settings, group: "Intelligence" },
];

interface QuickLeadHit {
  id: string;
  customerName: string;
  serviceRequested: string;
  status: string;
  zipCode: string | null;
}

export default function AppShell({
  title,
  subtitle,
  onDemoReset,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  onDemoReset?: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { pushToast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Global search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<QuickLeadHit[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Notifications & quick alerts
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [alerts, setAlerts] = useState<{ id: string; title: string; description: string; href?: string }[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/analytics?range=30d")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const items = (d.aiInsights?.items || []).map((it: any) => ({
          id: it.id,
          title: it.title,
          description: it.description,
          href: it.href,
        }));
        setAlerts(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/leads?search=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setSearchResults((d.leads || []).slice(0, 6)))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function executeReset() {
    if (resetting) return;
    setResetting(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (res.ok) {
        setConfirmResetOpen(false);
        pushToast({
          kind: "success",
          title: "Demo Environment Reset",
          description: "Restored 18 Summit Air Solutions leads, appointments, and baseline settings.",
        });
        if (onDemoReset) onDemoReset();
        else window.location.reload();
      } else {
        pushToast({ kind: "error", title: "Reset Failed", description: "Could not reset demo state." });
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-dvh flex bg-[#050914] text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#070d1b]/95 border-r border-slate-800/80 backdrop-blur-xl transition-all duration-200 ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-cyan-400/25 via-sky-500/20 to-violet-500/25 border border-cyan-400/35 flex items-center justify-center text-cyan-300 font-display font-bold text-sm shadow-glowCyan">
              LR
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm tracking-tight text-white truncate">
                  LeadRescue <span className="text-cyan-400">AI</span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">Summit Air Solutions</div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-4 space-y-5 overflow-y-auto">
          {["Core", "Operations", "Intelligence"].map((group) => (
            <div key={group}>
              {!collapsed && (
                <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  {group}
                </div>
              )}
              <div className="space-y-1">
                {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      className={`group flex items-center ${
                        collapsed ? "justify-center px-2" : "gap-3 px-3"
                      } py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                        active
                          ? "bg-gradient-to-r from-cyan-500/18 to-violet-500/10 text-cyan-200 border border-cyan-400/30 shadow-sm"
                          : "text-slate-400 hover:bg-slate-800/55 hover:text-slate-100 border border-transparent"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          active ? "text-cyan-400" : "text-slate-400 group-hover:text-cyan-300"
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800/80 space-y-2.5">
          <Link
            href="/website"
            target="_blank"
            title="Open Customer Website"
            className={`flex items-center justify-center gap-2 w-full ${
              collapsed ? "px-2" : "px-3"
            } py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-xs font-medium text-slate-200 border border-slate-700/70 hover:border-cyan-400/40 transition-colors`}
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            {!collapsed && <span>Open Customer Website</span>}
          </Link>

          {!collapsed && (
            <div className="flex items-start gap-2 text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-snug">Simulation Mode Active (No real SMS/Email)</span>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#070d1b] border-r border-slate-800 text-slate-100 flex flex-col h-full z-10 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300 font-display font-bold text-xs">
                  LR
                </div>
                <div>
                  <div className="font-display font-semibold text-sm text-white">LeadRescue AI</div>
                  <div className="text-[11px] text-slate-400">Summit Air Solutions</div>
                </div>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1 flex-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? "bg-cyan-500/15 text-cyan-200 border border-cyan-400/30"
                        : "text-slate-300 hover:bg-slate-800/70"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-cyan-400" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <Link
                href="/website"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
                <span>Open Customer Website</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setConfirmResetOpen(true);
                }}
                className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-xl border border-slate-800 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Demo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Enterprise Command Bar */}
        <header className="sticky top-0 z-30 bg-[#060b18]/85 backdrop-blur-xl border-b border-slate-800/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div ref={searchContainerRef} className="relative flex-1 max-w-md hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search leads, ZIPs, HVAC services... (Ctrl+K)"
                aria-label="Global lead search"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900/85 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/15"
              />
              {searchOpen && (searchQuery.trim() !== "" || searchResults.length > 0) && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl border border-slate-700/80 bg-[#0b1324] shadow-2xl overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-400">
                      No matching leads for &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800/80">
                      {searchResults.map((hit) => (
                        <button
                          key={hit.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                            router.push(`/leads/${hit.id}`);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {hit.customerName}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {hit.serviceRequested} · {hit.zipCode || "Charlotte, NC"}
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 shrink-0">
                            {hit.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Active Workspace Pill */}
            <div className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/75 border border-slate-800 text-xs text-slate-300">
              <Building2 className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-medium text-white">Summit Air Solutions</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">Charlotte, NC</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Simulation Mode Indicator */}
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              Interactive Demo Mode (Simulated AI)
            </span>

            {/* Quick Action: New Lead */}
            <Link
              href="/leads?create=1"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-sky-500 text-slate-950 hover:from-cyan-400 hover:to-sky-400 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Lead</span>
            </Link>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {alerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cyan-400" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-700/80 bg-[#0b1324] shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-display font-semibold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> AI Priority Alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-slate-400 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  <div className="divide-y divide-slate-800/80 max-h-72 overflow-y-auto">
                    {alerts.length === 0 ? (
                      <div className="p-4 text-xs text-slate-400">All queues caught up.</div>
                    ) : (
                      alerts.map((a) => (
                        <Link
                          key={a.id}
                          href={a.href || "/"}
                          onClick={() => setNotifOpen(false)}
                          className="block px-4 py-3 hover:bg-slate-800/60 transition-colors"
                        >
                          <div className="text-xs font-semibold text-cyan-200">{a.title}</div>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                            {a.description}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Reset Demo */}
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              disabled={resetting}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border border-slate-800 text-slate-300 bg-slate-900/80 hover:bg-slate-800 hover:text-white disabled:opacity-50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">{resetting ? "Resetting..." : "Reset Demo"}</span>
            </button>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Operator profile"
                className="inline-flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl border border-slate-800 bg-slate-900/80 hover:border-slate-700 transition-colors"
              >
                <span className="h-6 w-6 rounded-lg bg-gradient-to-br from-cyan-500/30 to-violet-500/30 border border-cyan-400/30 flex items-center justify-center text-cyan-200">
                  <User className="w-3.5 h-3.5" />
                </span>
                <span className="hidden xl:inline text-xs font-medium text-slate-200">
                  Dispatch Admin
                </span>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-700/80 bg-[#0b1324] shadow-2xl z-50 p-2">
                  <div className="px-3 py-2 border-b border-slate-800 mb-1">
                    <div className="text-xs font-semibold text-white">Summit Air Dispatch</div>
                    <div className="text-[11px] text-slate-400">US HVAC Operations · Demo</div>
                  </div>
                  <Link
                    href="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    Business Settings
                  </Link>
                  <Link
                    href="/website"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    Open Customer Website
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setConfirmResetOpen(true);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-amber-300 hover:bg-amber-500/10"
                  >
                    Reset Demo Dataset
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Sub-Header */}
        <div className="border-b border-slate-800/50 bg-[#070d1b]/45 px-4 sm:px-6 py-4">
          <div className="max-w-[1440px] w-full mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight truncate">
                {title}
              </h1>
              {subtitle && <p className="text-xs sm:text-sm text-slate-400 mt-0.5 truncate">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
          </div>
        </div>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Interactive Demo Data?"
        description="This restores all 18 fictional Summit Air Solutions leads, appointments, follow-ups, communications, and settings back to their initial seeded baseline."
        confirmLabel="Reset Demo Data"
        busy={resetting}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={executeReset}
      />
    </div>
  );
}
