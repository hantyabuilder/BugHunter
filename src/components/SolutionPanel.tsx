import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Loader2,
  RefreshCw,
  SearchCode,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import type {
  AgentKey,
  AgentRuntimeState,
  InvestigationResults,
} from '../types';
import { CodeBlock } from './CodeBlock';
import { MarkdownText } from './MarkdownText';
import { PIPELINE_AGENTS } from './PipelineBar';

interface SolutionPanelProps {
  activeTab: AgentKey;
  onChangeTab: (tab: AgentKey) => void;
  agentStates: Record<AgentKey, AgentRuntimeState>;
  results: InvestigationResults;
  isPipelineRunning: boolean;
  hasAnyResult: boolean;
  onRetryAgent: (key: AgentKey) => void;
  onDownloadReport: () => void;
  onLoadDefaultSample: () => void;
}

function getCopyableContent(
  tab: AgentKey,
  results: InvestigationResults,
  patchView: 'code' | 'diff'
): { text: string; label: string } {
  if (tab === 'investigator' && results.investigator) {
    const r = results.investigator;
    return {
      label: 'Salin Analisis',
      text: `# ${r.title}\nSeverity: ${r.severity} (${r.errorType})\nLokasi: ${r.rootCauseLine}\n\n${r.summary}\n\n## Alur Data\n${r.dataFlowSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n## Dampak Sampingan\n${r.sideEffects.map((s) => `- ${s}`).join('\n')}\n\n${r.technicalBreakdown}`,
    };
  }
  if (tab === 'reproducer' && results.reproducer) {
    return { label: 'Salin Kode', text: results.reproducer.scriptCode };
  }
  if (tab === 'patcher' && results.patcher) {
    return {
      label: patchView === 'diff' ? 'Salin Diff' : 'Salin Kode',
      text:
        patchView === 'diff'
          ? results.patcher.unifiedDiff
          : results.patcher.patchedCode,
    };
  }
  if (tab === 'tester' && results.tester) {
    return { label: 'Salin Kode', text: results.tester.testSuiteCode };
  }
  return { label: 'Salin Kode', text: '' };
}

function CommandBar({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#090E1A] px-3.5 py-2">
      <div className="flex min-w-0 items-center gap-2 font-mono text-xs text-emerald-300">
        <Terminal className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        <code className="truncate">{command}</code>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-emerald-400" />
            <span className="text-emerald-300">Tersalin</span>
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" />
            <span>Salin</span>
          </>
        )}
      </button>
    </div>
  );
}

function LoadingSkeleton({ agentTitle }: { agentTitle: string }) {
  return (
    <div className="flex flex-col gap-5 py-2">
      <div className="flex items-center gap-2.5 text-sm font-medium text-amber-300">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>{agentTitle} sedang menganalisis...</span>
      </div>
      <div className="space-y-2.5">
        <div className="h-5 w-2/3 animate-pulse rounded bg-slate-800/80" />
        <div className="h-4 w-full animate-pulse rounded bg-slate-800/60" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-slate-800/60" />
      </div>
      <div className="h-52 w-full animate-pulse rounded-lg border border-slate-800 bg-[#090E1A]" />
      <div className="space-y-2">
        <div className="h-4 w-1/3 animate-pulse rounded bg-slate-800/70" />
        <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-800/50" />
        <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-800/50" />
      </div>
    </div>
  );
}

export function SolutionPanel({
  activeTab,
  onChangeTab,
  agentStates,
  results,
  isPipelineRunning,
  hasAnyResult,
  onRetryAgent,
  onDownloadReport,
  onLoadDefaultSample,
}: SolutionPanelProps) {
  const [copiedMain, setCopiedMain] = useState(false);
  const [patchView, setPatchView] = useState<'code' | 'diff'>('code');

  const activeState = agentStates[activeTab];
  const activeAgentMeta = PIPELINE_AGENTS.find((a) => a.key === activeTab)!;
  const copyMeta = getCopyableContent(activeTab, results, patchView);

  const handleCopyMain = async () => {
    if (!copyMeta.text) return;
    try {
      await navigator.clipboard.writeText(copyMeta.text);
      setCopiedMain(true);
      setTimeout(() => setCopiedMain(false), 1800);
    } catch {
      setCopiedMain(false);
    }
  };

  const canRetry =
    !isPipelineRunning &&
    (activeTab === 'investigator'
      ? activeState.status === 'completed' || activeState.status === 'error'
      : Boolean(results.investigator) &&
        (activeTab !== 'tester' || Boolean(results.patcher)));

  return (
    <div id="inspeksi" className="flex flex-1 flex-col min-h-0">
      {/* Tab Header & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0D1424] px-4 py-2.5 sm:px-5">
        <div
          role="tablist"
          aria-label="Inspeksi Hasil Agen"
          className="flex flex-wrap items-center gap-1"
        >
          {PIPELINE_AGENTS.map((agent) => {
            const isSelected = activeTab === agent.key;
            const st = agentStates[agent.key].status;
            return (
              <button
                key={agent.key}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => onChangeTab(agent.key)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                  isSelected
                    ? 'bg-slate-800 text-amber-300'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {agent.step}.
                </span>
                <span>{agent.shortLabel}</span>
                {st === 'completed' && (
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                )}
                {st === 'running' && (
                  <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
                )}
                {st === 'error' && (
                  <AlertTriangle className="h-3 w-3 text-rose-400" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canRetry && (
            <button
              type="button"
              onClick={() => onRetryAgent(activeTab)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-700/90 bg-slate-800/60 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Ulangi</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyMain}
            disabled={!copyMeta.text}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-700/90 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copiedMain ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{copyMeta.label}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDownloadReport}
            disabled={!hasAnyResult}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Unduh Laporan Perbaikan (.md)</span>
            <span className="sm:hidden">Unduh .md</span>
          </button>
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {activeState.status === 'running' && (
          <LoadingSkeleton agentTitle={`Agen ${activeAgentMeta.step}: ${activeAgentMeta.title}`} />
        )}

        {activeState.status === 'error' && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div className="flex-1 space-y-2">
                <h3 className="text-sm font-semibold text-rose-200">
                  Agen {activeAgentMeta.step} gagal menyelesaikan tugas
                </h3>
                <p className="text-[13px] leading-relaxed text-rose-100/90">
                  {activeState.error || 'Terjadi gangguan saat memanggil layanan AI.'}
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={isPipelineRunning}
                    onClick={() => onRetryAgent(activeTab)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-500/30 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi Agen Ini</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {activeState.status === 'idle' && !results[activeTab] && (
          <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center px-4">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-[#11192B] text-amber-400">
              {activeTab === 'investigator' && <SearchCode className="h-6 w-6" />}
              {activeTab === 'reproducer' && <FileCode2 className="h-6 w-6" />}
              {activeTab === 'patcher' && <Wrench className="h-6 w-6" />}
              {activeTab === 'tester' && <ShieldCheck className="h-6 w-6" />}
            </div>
            <h3 className="text-base font-semibold text-slate-100">
              {hasAnyResult
                ? `${activeAgentMeta.role} belum dijalankan`
                : 'Siap menyelidiki bug Anda'}
            </h3>
            <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-slate-400">
              {hasAnyResult
                ? 'Jalankan ulang pipeline atau klik tombol di bawah untuk memproses tahap agen ini.'
                : 'Masukkan pesan error dan potongan kode di panel kiri, lalu jalankan investigasi 4 Agen berurutan untuk mendapatkan akar masalah, skrip reproduksi, patch, dan test suite.'}
            </p>
            {!hasAnyResult ? (
              <div className="mt-5 flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={onLoadDefaultSample}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/12 px-4 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
                >
                  <span>Muat Contoh Kasus Bug</span>
                </button>
                <div className="grid w-full max-w-xl grid-cols-1 gap-2 text-left sm:grid-cols-2">
                  {PIPELINE_AGENTS.map((a) => (
                    <div
                      key={a.key}
                      className="flex items-start gap-2.5 rounded-lg border border-slate-800/80 bg-[#0D1424] px-3 py-2.5"
                    >
                      <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums">
                        {a.step}.
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-200">
                          {a.shortLabel}
                        </div>
                        <div className="text-[11px] text-slate-500">{a.role}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              canRetry && (
                <button
                  type="button"
                  onClick={() => onRetryAgent(activeTab)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                >
                  <span>Jalankan Agen {activeAgentMeta.step}</span>
                </button>
              )
            )}
          </div>
        )}

        {/* AGEN 1: ROOT CAUSE */}
        {activeTab === 'investigator' && results.investigator && activeState.status !== 'running' && (
          <div className="space-y-6">
            <div className="border-b border-slate-800/90 pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span
                  className={`font-semibold ${
                    results.investigator.severity === 'Kritis' ||
                    results.investigator.severity === 'Tinggi'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  Keparahan: {results.investigator.severity}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-mono text-slate-300">
                  {results.investigator.errorType}
                </span>
              </div>
              <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-slate-50 text-balance">
                {results.investigator.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-slate-300">
                {results.investigator.summary}
              </p>
            </div>

            <div className="rounded-lg border border-amber-500/30 bg-amber-500/8 px-4 py-3">
              <div className="text-xs font-medium text-amber-300">
                Lokasi Penyebab Utama
              </div>
              <code className="mt-1 block break-words font-mono text-[13px] text-amber-100">
                {results.investigator.rootCauseLine}
              </code>
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-slate-100">
                  Alur Data Pemicu Error
                </h4>
                <ol className="space-y-2">
                  {results.investigator.dataFlowSteps.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-300"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-800 font-mono text-[11px] font-semibold tabular-nums text-amber-300">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-slate-100">
                  Dampak Sampingan
                </h4>
                <ul className="space-y-2">
                  {results.investigator.sideEffects.map((effect, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-300"
                    >
                      <AlertTriangle className="mt-1 h-3.5 w-3.5 shrink-0 text-amber-400/90" />
                      <span>{effect}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-4">
              <h4 className="mb-2 text-sm font-semibold text-slate-100">
                Penjelasan Teknis Langkah demi Langkah
              </h4>
              <MarkdownText content={results.investigator.technicalBreakdown} />
            </div>

            {results.investigator.assumptions.length > 0 && (
              <div className="border-t border-slate-800/80 pt-4">
                <h4 className="mb-2 text-xs font-semibold text-slate-400">
                  Asumsi Investigasi
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-400">
                  {results.investigator.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* AGEN 2: REPRODUCER */}
        {activeTab === 'reproducer' && results.reproducer && activeState.status !== 'running' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Skrip Reproduksi Minimal (Failing Test)
              </h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-300">
                {results.reproducer.explanation}
              </p>
            </div>

            <CommandBar command={results.reproducer.runCommand} />

            <CodeBlock
              code={results.reproducer.scriptCode}
              language={results.reproducer.codeLanguage}
              filename={results.reproducer.filename}
            />

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-amber-300">
                Output Kegagalan yang Diharapkan (Sebelum Patch)
              </h4>
              <CodeBlock
                code={results.reproducer.expectedFailureOutput}
                language="text"
                filename="terminal output"
                showLineNumbers={false}
                maxHeightClass="max-h-52"
              />
            </div>

            {results.reproducer.prerequisites.length > 0 && (
              <div className="border-t border-slate-800/80 pt-4">
                <h4 className="mb-1.5 text-xs font-semibold text-slate-400">
                  Catatan Eksekusi
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-400">
                  {results.reproducer.prerequisites.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* AGEN 3: PATCHER */}
        {activeTab === 'patcher' && results.patcher && activeState.status !== 'running' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <h3 className="text-base font-semibold text-slate-100">
                  Perbaikan Kode Presisi (Surgical Patch)
                </h3>
                <p className="mt-1 text-[13.5px] leading-relaxed text-slate-300">
                  {results.patcher.patchSummary}
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090E1A] p-1">
                <button
                  type="button"
                  onClick={() => setPatchView('code')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    patchView === 'code'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Kode Lengkap
                </button>
                <button
                  type="button"
                  onClick={() => setPatchView('diff')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    patchView === 'diff'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Unified Diff
                </button>
              </div>
            </div>

            {patchView === 'code' ? (
              <CodeBlock
                code={results.patcher.patchedCode}
                language={results.patcher.codeLanguage}
                filename={results.patcher.filename}
              />
            ) : (
              <CodeBlock
                code={results.patcher.unifiedDiff}
                language="diff"
                filename={`${results.patcher.filename}.patch`}
                isDiff
              />
            )}

            <div className="space-y-2.5">
              <h4 className="text-sm font-semibold text-slate-100">
                Ringkasan Perubahan (Diff Explanation)
              </h4>
              <div className="divide-y divide-slate-800/80 overflow-hidden rounded-lg border border-slate-800 bg-[#0D1424]">
                {results.patcher.diffExplanations.map((item, i) => (
                  <div key={i} className="grid grid-cols-1 gap-1.5 px-4 py-3 sm:grid-cols-12 sm:gap-4">
                    <div className="sm:col-span-3 font-mono text-xs font-medium text-amber-300 break-words">
                      {item.section}
                    </div>
                    <div className="sm:col-span-4 text-[13px] text-slate-100">
                      {item.change}
                    </div>
                    <div className="sm:col-span-5 text-[12.5px] leading-relaxed text-slate-400">
                      {item.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {results.patcher.safetyNotes.length > 0 && (
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-4 py-3.5">
                <h4 className="mb-1.5 text-xs font-semibold text-emerald-300">
                  Jaminan Keamanan &amp; Catatan Code Review
                </h4>
                <ul className="space-y-1 text-xs leading-relaxed text-emerald-100/85 list-disc pl-4">
                  {results.patcher.safetyNotes.map((note, i) => (
                    <li key={i}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* AGEN 4: TESTER */}
        {activeTab === 'tester' && results.tester && activeState.status !== 'running' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="font-semibold text-emerald-400">
                  Framework: {results.tester.framework}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="tabular-nums">
                  {results.tester.edgeCases.length} skenario uji
                </span>
              </div>
              <h3 className="mt-1 text-base font-semibold text-slate-100">
                Regression &amp; Edge-Case Test Suite
              </h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-300">
                {results.tester.coverageSummary}
              </p>
            </div>

            <CommandBar command={results.tester.runCommand} />

            <CodeBlock
              code={results.tester.testSuiteCode}
              language={results.tester.codeLanguage}
              filename={results.tester.filename}
            />

            <div className="space-y-2.5">
              <h4 className="text-sm font-semibold text-slate-100">
                Daftar Skenario &amp; Kasus Batas Tercakup
              </h4>
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full min-w-[540px] border-collapse text-left text-[12.5px]">
                  <thead className="border-b border-slate-800 bg-[#0D1424] text-slate-400">
                    <tr>
                      <th className="px-3.5 py-2.5 font-medium">Kategori</th>
                      <th className="px-3.5 py-2.5 font-medium">Skenario</th>
                      <th className="px-3.5 py-2.5 font-medium">Verifikasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 bg-[#090E1A]">
                    {results.tester.edgeCases.map((ec, i) => (
                      <tr key={i} className="hover:bg-slate-800/30">
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-emerald-300">
                          {ec.category}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-100">
                          {ec.name}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-400">
                          {ec.assertion}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
