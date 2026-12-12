"use client";

import { Activity, Cpu, FileCode2, Play, ShieldCheck, User, LogOut } from "lucide-react";
import type { BackendMode } from "@/lib/amplify-backend";
import type { SessionUser } from "@/types/incident";

export type WorkspaceTab = "replay" | "ingest" | "gameday" | "architecture";

interface NavbarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  backendMode: BackendMode;
  user: SessionUser | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: typeof Play }> = [
  { id: "replay", label: "Flight Recorder", icon: Play },
  { id: "ingest", label: "Log-to-Graph", icon: FileCode2 },
  { id: "gameday", label: "GameDay Drills", icon: ShieldCheck },
  { id: "architecture", label: "AWS Stack", icon: Cpu }
];

export function Navbar({
  activeTab,
  onSelectTab,
  backendMode,
  user,
  onOpenAuth,
  onSignOut
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090D16]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-white">
                Faultline
              </span>
              <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-300">
                Amplify Gen 3
              </span>
            </div>
            <p className="hidden text-xs text-slate-400 sm:block">
              Incident Flight Recorder &amp; Living Runbook OS
            </p>
          </div>
        </div>

        <nav
          aria-label="Workspace modes"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#101726] p-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 shadow-inner ring-1 ring-cyan-500/40"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <span
            title={
              backendMode === "amplify-postgres"
                ? "Connected to AWS Amplify Gen 3 Managed PostgreSQL 17"
                : "Running in zero-config Local Preview mode with seeded scenarios"
            }
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium md:inline-flex ${
              backendMode === "amplify-postgres"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-200"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                backendMode === "amplify-postgres" ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {backendMode === "amplify-postgres"
              ? "Aurora Postgres Live"
              : "Local Preview Mode"}
          </span>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 sm:inline-flex">
                <User className="h-3.5 w-3.5 text-cyan-400" />
                <span>{user.name || user.email}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-200"
            >
              <User className="h-3.5 w-3.5 text-cyan-400" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

