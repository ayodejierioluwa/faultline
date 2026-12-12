"use client";

import Link from "next/link";
import { Download, ExternalLink, LogOut, User } from "lucide-react";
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
    <header className="sticky top-0 z-30 border-b border-[#E5E5E0] bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Crisp Architectural Mark + Scenario Picker */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSelectTab("replay")}
            className="flex items-center gap-2 text-left"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#111110]">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 13H7.5L10 6.5L13.5 17.5L16 11.5H21"
                  stroke="#FFFFFF"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="13.5" cy="17.5" r="1.7" fill="#EF4444" />
              </svg>
            </span>
            <span className="text-sm font-semibold tracking-[-0.02em] text-[#111110]">
              Faultline
            </span>
          </button>

          <span className="hidden text-[#D6D6CE] sm:inline">/</span>

          <label htmlFor="incident-select" className="sr-only">
            Select incident scenario
          </label>
          <select
            id="incident-select"
            value={selectedSlug}
            onChange={(e) => onSelectIncident(e.target.value)}
            className="max-w-[190px] truncate rounded-md border border-[#E2E2DC] bg-[#F7F7F4] px-2.5 py-1 text-xs font-medium text-[#111110] transition hover:border-[#C8C8BE] focus:border-[#111110] focus:outline-none sm:max-w-[260px]"
          >
            {incidents.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.severity} · {item.title}
              </option>
            ))}
          </select>
        </div>

        {/* Center: Tactile Segmented Mode Switcher */}
        <nav
          aria-label="Workspace modes"
          className="hidden items-center gap-0.5 rounded-lg border border-[#E5E5E0] bg-[#F1F1EC] p-0.5 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`rounded-md px-3.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-white text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.06)]"
                    : "text-[#57564F] hover:text-[#111110]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Quiet Actions + Auth */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExportMarkdown}
            title="Export COE Markdown"
            className="hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#57564F] transition hover:bg-[#F1F1EC] hover:text-[#111110] sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>

          {canShareReport && (
            <Link
              href={`/share/${selectedSlug}`}
              className="hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#57564F] transition hover:bg-[#F1F1EC] hover:text-[#111110] sm:inline-flex"
            >
              <span>COE</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E2DC] bg-white px-2.5 py-1 text-xs font-medium text-[#111110] transition hover:bg-[#F7F7F4]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#57564F]" />
              <span className="hidden sm:inline">{user.name || user.email}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E2DC] bg-white px-2.5 py-1 text-xs font-medium text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.03)] transition hover:border-[#C8C8BE] hover:bg-[#FAFAF8]"
            >
              <User className="h-3.5 w-3.5 text-[#57564F]" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav Strip */}
      <div className="flex items-center justify-center gap-1 border-t border-[#E5E5E0] bg-[#FAFAF8] px-4 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                active
                  ? "bg-white text-[#111110] shadow-xs"
                  : "text-[#57564F]"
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
