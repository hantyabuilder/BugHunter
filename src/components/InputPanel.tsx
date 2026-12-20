import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  BugSampleCase,
  LanguageOptionId,
  SavedSession,
} from '../types';
import { BUG_SAMPLES, LANGUAGE_OPTIONS } from '../data/samples';

interface InputPanelProps {
  language: LanguageOptionId;
  errorLog: string;
  sourceCode: string;
  extraContext: string;
  isRunning: boolean;
  currentStepLabel: string;
  validationError: string | null;
  history: SavedSession[];
  onChangeLanguage: (lang: LanguageOptionId) => void;
  onChangeErrorLog: (val: string) => void;
  onChangeSourceCode: (val: string) => void;
  onChangeExtraContext: (val: string) => void;
  onLoadSample: (sample: BugSampleCase) => void;
  onRunPipeline: () => void;
  onStopPipeline: () => void;
  onReset: () => void;
  onRestoreSession: (session: SavedSession) => void;
  onClearHistory: () => void;
}

export function InputPanel({
  language,
  errorLog,
  sourceCode,
  extraContext,
  isRunning,
  currentStepLabel,
  validationError,
  history,
  onChangeLanguage,
  onChangeErrorLog,
  onChangeSourceCode,
  onChangeExtraContext,
  onLoadSample,
  onRunPipeline,
  onStopPipeline,
  onReset,
  onRestoreSession,
  onClearHistory,
}: InputPanelProps) {
  const [showExtra, setShowExtra] = useState(false);
  const [showSampleMenu, setShowSampleMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const codeLineCount = sourceCode ? sourceCode.split('\n').length : 0;

  const handleQuickLoadSample = () => {
    const matching = BUG_SAMPLES.find((s) => s.language === language);
    if (matching) {
      onLoadSample(matching);
      setShowSampleMenu(false);
    } else {
      setShowSampleMenu((prev) => !prev);
    }
  };

  return (
    <aside className="flex flex-col border-b border-slate-800/90 bg-[#0F172A] lg:border-b-0 lg:border-r">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-100">
            Laporan Error &amp; Kode
          </h2>
          <p className="text-xs text-slate-400">
            Tempel stacktrace dan kode sumber untuk diinvestigasi 4 agen.
          </p>
        </div>

        <div className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleQuickLoadSample}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-amber-300 transition-colors hover:border-amber-500/50 hover:bg-slate-800 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Muat Contoh Kasus Bug</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSampleMenu((prev) => !prev)}
            disabled={isRunning}
            aria-label="Pilih contoh kasus bug lain"
            className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-md border border-slate-700 bg-slate-800/80 text-slate-300 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-50"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {showSampleMenu && (
            <>
              <button
                type="button"
                aria-label="Tutup daftar contoh"
                className="fixed inset-0 z-20 cursor-default"
                onClick={() => setShowSampleMenu(false)}
              />
              <div className="absolute right-0 top-full z-30 mt-2 w-80 overflow-hidden rounded-lg border border-slate-700 bg-[#11192B] shadow-2xl">
                <div className="border-b border-slate-800 px-3.5 py-2 text-xs font-medium text-slate-400">
                  Pilih contoh kasus bug
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/70">
                  {BUG_SAMPLES.map((sample) => {
                    const langMeta = LANGUAGE_OPTIONS.find(
                      (l) => l.id === sample.language
                    );
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          onLoadSample(sample);
                          setShowSampleMenu(false);
                        }}
                        className="flex w-full flex-col gap-0.5 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-800/70"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300/90 font-mono">
                          <span>{langMeta?.shortLabel}</span>
                        </div>
                        <span className="text-xs font-semibold text-slate-100">
                          {sample.title}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {sample.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Form Body */}
      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Language / Framework Selector */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="language-select"
            className="text-xs font-medium text-slate-300"
          >
            Bahasa / Framework Pengujian
          </label>
          <select
            id="language-select"
            value={language}
            disabled={isRunning}
            onChange={(e) =>
              onChangeLanguage(e.target.value as LanguageOptionId)
            }
            className="w-full rounded-lg border border-slate-700/90 bg-[#090E1A] px-3 py-2 text-[13px] font-medium text-slate-100 transition-colors focus:border-amber-500/70 focus:outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#0F172A]">
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Error Log / Stacktrace */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="error-log"
              className="text-xs font-medium text-slate-300"
            >
              Pesan Error / Stacktrace / Deskripsi Bug
            </label>
            <span className="font-mono text-[11px] tabular-nums text-slate-500">
              {errorLog.length} karakter
            </span>
          </div>
          <textarea
            id="error-log"
            value={errorLog}
            disabled={isRunning}
            onChange={(e) => onChangeErrorLog(e.target.value)}
            rows={6}
            spellCheck={false}
            placeholder={`Contoh:\nTypeError: Cannot read properties of undefined (reading 'percent')\n    at calculateOrderTotal (src/billing/checkout.ts:34:31)`}
            className="w-full resize-y rounded-lg border border-slate-700/90 bg-[#090E1A] px-3.5 py-2.5 font-mono text-[12.5px] leading-relaxed text-amber-100/95 placeholder:text-slate-600 focus:border-amber-500/70 focus:outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60"
          />
        </div>

        {/* Source Code */}
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="source-code"
              className="text-xs font-medium text-slate-300"
            >
              Potongan Kode Sumber Terkait
            </label>
            <span className="font-mono text-[11px] tabular-nums text-slate-500">
              {codeLineCount} baris
            </span>
          </div>
          <textarea
            id="source-code"
            value={sourceCode}
            disabled={isRunning}
            onChange={(e) => onChangeSourceCode(e.target.value)}
            rows={11}
            spellCheck={false}
            placeholder="Tempel fungsi, modul, atau class yang memicu error di sini..."
            className="min-h-[220px] w-full flex-1 resize-y rounded-lg border border-slate-700/90 bg-[#090E1A] px-3.5 py-2.5 font-mono text-[12.5px] leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-amber-500/70 focus:outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60"
          />
        </div>

        {/* Optional Context Toggle */}
        <div>
          <button
            type="button"
            onClick={() => setShowExtra((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
          >
            {showExtra ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>Konteks tambahan (opsional)</span>
          </button>

          {showExtra && (
            <textarea
              value={extraContext}
              disabled={isRunning}
              onChange={(e) => onChangeExtraContext(e.target.value)}
              rows={2}
              placeholder="Versi runtime, environment, atau langkah reproduksi manual..."
              className="mt-2 w-full resize-none rounded-lg border border-slate-700/90 bg-[#090E1A] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-amber-500/70 focus:outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60"
            />
          )}
        </div>

        {/* Validation Alert */}
        {validationError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {validationError}
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="flex flex-col gap-2.5 pt-1">
          {!isRunning ? (
            <button
              type="button"
              onClick={onRunPipeline}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Jalankan Investigasi Bug Multi-Agent</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-sm font-medium text-amber-200">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span className="truncate">{currentStepLabel}</span>
              </div>
              <button
                type="button"
                onClick={onStopPipeline}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-200"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Hentikan</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <button
              type="button"
              disabled={isRunning}
              onClick={onReset}
              className="inline-flex items-center gap-1.5 py-1 transition-colors hover:text-slate-200 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Formulir</span>
            </button>

            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory((prev) => !prev)}
                className="inline-flex items-center gap-1.5 py-1 transition-colors hover:text-amber-300"
              >
                <History className="h-3.5 w-3.5" />
                <span className="tabular-nums">
                  Riwayat Lokal ({history.length})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Local History List */}
        {showHistory && history.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#0B1120]">
            <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-xs text-slate-400">
              <span>Sesi Tersimpan (Browser)</span>
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
                <span>Hapus</span>
              </button>
            </div>
            <div className="divide-y divide-slate-800/80 max-h-48 overflow-y-auto">
              {history.map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => {
                    onRestoreSession(session);
                    setShowHistory(false);
                  }}
                  className="flex w-full flex-col gap-0.5 px-3 py-2 text-left transition-colors hover:bg-slate-800/60"
                >
                  <span className="truncate text-xs font-medium text-slate-200">
                    {session.title}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {session.language} · {session.savedAt}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
