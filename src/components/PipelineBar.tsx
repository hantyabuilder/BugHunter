import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCode2,
  Loader2,
  SearchCode,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { AgentKey, AgentRuntimeState } from '../types';

export interface PipelineAgentMeta {
  key: AgentKey;
  step: number;
  title: string;
  role: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const PIPELINE_AGENTS: PipelineAgentMeta[] = [
  {
    key: 'investigator',
    step: 1,
    title: 'Root Cause Investigator',
    role: 'Penyelidik Akar Masalah',
    shortLabel: 'Analisis Root Cause',
    icon: SearchCode,
  },
  {
    key: 'reproducer',
    step: 2,
    title: 'Bug Repro Writer',
    role: 'Pembuat Skrip Reproduksi',
    shortLabel: 'Skrip Reproduksi',
    icon: FileCode2,
  },
  {
    key: 'patcher',
    step: 3,
    title: 'Surgical Patch Engineer',
    role: 'Insinyur Perbaikan Kode',
    shortLabel: 'Kode Perbaikan (Patch)',
    icon: Wrench,
  },
  {
    key: 'tester',
    step: 4,
    title: 'Regression Test Builder',
    role: 'Pembuat Pengujian Regresi',
    shortLabel: 'Regression Test Suite',
    icon: ShieldCheck,
  },
];

interface PipelineBarProps {
  agentStates: Record<AgentKey, AgentRuntimeState>;
  activeTab: AgentKey;
  onSelectAgent: (key: AgentKey) => void;
}

function formatDuration(ms?: number): string {
  if (!ms) return '';
  return `${(ms / 1000).toFixed(1)} dtk`;
}

export function PipelineBar({
  agentStates,
  activeTab,
  onSelectAgent,
}: PipelineBarProps) {
  return (
    <section
      id="pipeline"
      aria-label="Pipeline 4 Agen AI"
      className="border-b border-slate-800/90 bg-[#0D1424]"
    >
      <div className="mx-auto max-w-[1520px] px-4 py-3 sm:px-6">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 lg:gap-3">
          {PIPELINE_AGENTS.map((agent, idx) => {
            const state = agentStates[agent.key];
            const isSelected = activeTab === agent.key;
            const Icon = agent.icon;

            const statusLabel =
              state.status === 'running'
                ? 'Berjalan'
                : state.status === 'completed'
                ? 'Selesai'
                : state.status === 'error'
                ? 'Gagal'
                : 'Menunggu';

            const statusTextClass =
              state.status === 'running'
                ? 'text-amber-300'
                : state.status === 'completed'
                ? 'text-emerald-400'
                : state.status === 'error'
                ? 'text-rose-400'
                : 'text-slate-500';

            const surfaceClass = isSelected
              ? 'border-amber-500/60 bg-slate-800/75'
              : 'border-slate-800 bg-[#11192B]/80 hover:border-slate-700 hover:bg-slate-800/45';

            return (
              <div key={agent.key} className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => onSelectAgent(agent.key)}
                  className={`group relative flex w-full flex-col gap-1.5 overflow-hidden rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${surfaceClass}`}
                >
                  {/* Top progress hairline */}
                  {state.status === 'running' && (
                    <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-amber-500/20">
                      <div className="animate-subtle-progress h-full w-1/3 bg-amber-400" />
                    </div>
                  )}
                  {state.status === 'completed' && (
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-emerald-500/80" />
                  )}
                  {state.status === 'error' && (
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-rose-500/80" />
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-mono font-semibold tabular-nums ${
                          state.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : state.status === 'running'
                            ? 'bg-amber-500/15 text-amber-300'
                            : state.status === 'error'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {agent.step}
                      </span>
                      <span className="truncate text-[13px] font-semibold text-slate-100">
                        {agent.title}
                      </span>
                    </div>

                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-400">{agent.role}</span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 font-medium tabular-nums ${statusTextClass}`}
                    >
                      {state.status === 'running' && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      {state.status === 'completed' && (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {state.status === 'error' && (
                        <AlertCircle className="h-3 w-3" />
                      )}
                      {state.status === 'idle' && <Clock className="h-3 w-3" />}
                      <span>{statusLabel}</span>
                      {state.durationMs && state.status === 'completed' && (
                        <span className="font-mono text-[11px] text-slate-400">
                          · {formatDuration(state.durationMs)}
                        </span>
                      )}
                    </span>
                  </div>
                </button>

                {idx < PIPELINE_AGENTS.length - 1 && (
                  <ChevronRight
                    aria-hidden="true"
                    className="pointer-events-none -mr-2.5 ml-0.5 hidden h-3.5 w-3.5 shrink-0 text-slate-700 lg:block"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
