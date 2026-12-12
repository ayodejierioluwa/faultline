"use client";

import Link from "next/link";
import { Activity, Download, ExternalLink, LogOut, User } from "lucide-react";
import type { Incident, SessionUser } from "@/types/incident";

export type WorkspaceTab = "replay" | "ingest" | "gameday" | "architecture";

interface NavbarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  incidents: Incident[];
  selectedSlug: string;
  onSelectIncident: (slug: string) => void;
  canShareReport: boolean;
  onExportMarkdown: () => void;
  user: SessionUser | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "replay", label: "Replay" },
  { id: "ingest", label: "Parse Logs" },
  { id: "gameday", label: "Drill" }
];

export function Navbar({
  activeTab,
  onSelectTab,
  incidents,
  selectedSlug,
  onSelectIncident,
  canShareReport,
  onExportMarkdown,
  user,
  onOpenAuth,
  onSignOut
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#090D16]/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Wordmark + Compact Scenario Picker */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectTab("replay")}
            className="flex items-center gap-2 text-left"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
              <Activity className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-white">
              Faultline
            </span>
          </button>

          <span className="hidden text-slate-700 sm:inline">/</span>

          <label htmlFor="incident-select" className="sr-only">
            Select incident scenario
          </label>
          <select
            id="incident-select"
            value={selectedSlug}
            onChange={(e) => onSelectIncident(e.target.value)}
            className="max-w-[200px] truncate rounded-md border border-slate-800 bg-[#0D1320] px-2.5 py-1 text-xs text-slate-200 transition hover:border-slate-700 focus:border-cyan-500 focus:outline-none sm:max-w-[250px]"
          >
            {incidents.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.severity} · {item.title}
              </option>
            ))}
          </select>
        </div>

        {/* Center: 3 Calm Mode Tabs */}
        <nav
          aria-label="Workspace modes"
          className="hidden items-center gap-1 rounded-lg border border-slate-800/80 bg-[#0D1320] p-0.5 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Quiet Actions + Auth */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportMarkdown}
            title="Export COE Markdown"
            className="hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-slate-400 transition hover:bg-slate-800/70 hover:text-slate-100 sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>

          {canShareReport && (
            <Link
              href={`/share/${selectedSlug}`}
              className="hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-slate-400 transition hover:bg-slate-800/70 hover:text-cyan-200 sm:inline-flex"
            >
              <span>COE</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0D1320] px-2.5 py-1 text-xs text-slate-300 transition hover:border-slate-700 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5 text-slate-400" />
              <span className="hidden sm:inline">{user.name || user.email}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0D1320] px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
            >
              <User className="h-3.5 w-3.5 text-cyan-400" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav Strip */}
      <div className="flex items-center justify-center gap-1 border-t border-slate-800/60 px-4 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                active ? "bg-slate-800 text-white" : "text-slate-400"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
