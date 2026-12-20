import React, { useEffect, useRef, useState } from 'react';
import { Bug, Download } from 'lucide-react';
import type {
  AgentKey,
  AgentRuntimeState,
  BugSampleCase,
  ChatMessage,
  ChatTargetAgent,
  InvestigationResults,
  LanguageOptionId,
  PatchResult,
  ReproResult,
  RootCauseResult,
  SavedSession,
  TestSuiteResult,
} from './types';
import { BUG_SAMPLES } from './data/samples';
import {
  buildMarkdownReport,
  downloadMarkdownFile,
} from './utils/reportExporter';
import { PipelineBar, PIPELINE_AGENTS } from './components/PipelineBar';
import { InputPanel } from './components/InputPanel';
import { SolutionPanel } from './components/SolutionPanel';
import { ChatBox } from './components/ChatBox';

const STORAGE_KEY = 'bughunter_saved_sessions_v1';

const INITIAL_AGENT_STATES: Record<AgentKey, AgentRuntimeState> = {
  investigator: { status: 'idle' },
  reproducer: { status: 'idle' },
  patcher: { status: 'idle' },
  tester: { status: 'idle' },
};

function readHistory(): SavedSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function postAgent<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<{ result: T; durationMs: number }> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request gagal (HTTP ${res.status})`);
  }
  return data as { result: T; durationMs: number };
}

export default function App() {
  const [language, setLanguage] = useState<LanguageOptionId>('ts-vitest');
  const [errorLog, setErrorLog] = useState('');
  const [sourceCode, setSourceCode] = useState('');
  const [extraContext, setExtraContext] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AgentKey>('investigator');
  const [agentStates, setAgentStates] =
    useState<Record<AgentKey, AgentRuntimeState>>(INITIAL_AGENT_STATES);
  const [results, setResults] = useState<InvestigationResults>({});
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [currentStepLabel, setCurrentStepLabel] = useState('');

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatTarget, setChatTarget] = useState<ChatTargetAgent>('all');
  const [isChatSending, setIsChatSending] = useState(false);

  const [history, setHistory] = useState<SavedSession[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setHistory(readHistory());
  }, []);

  const persistSession = (
    title: string,
    finalResults: InvestigationResults
  ) => {
    const newEntry: SavedSession = {
      id: `${Date.now()}`,
      savedAt: new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      title,
      language,
      errorLog,
      sourceCode,
      extraContext,
      results: finalResults,
    };
    const next = [newEntry, ...history].slice(0, 5);
    setHistory(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const setAgentStatus = (key: AgentKey, next: AgentRuntimeState) => {
    setAgentStates((prev) => ({ ...prev, [key]: next }));
  };

  const handleLoadSample = (sample: BugSampleCase) => {
    setLanguage(sample.language);
    setErrorLog(sample.errorLog);
    setSourceCode(sample.sourceCode);
    setExtraContext(sample.extraContext ?? '');
    setValidationError(null);
  };

  const handleLoadDefaultSample = () => {
    const matching =
      BUG_SAMPLES.find((s) => s.language === language) ?? BUG_SAMPLES[0];
    handleLoadSample(matching);
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    setIsPipelineRunning(false);
    setCurrentStepLabel('');
    setErrorLog('');
    setSourceCode('');
    setExtraContext('');
    setValidationError(null);
    setResults({});
    setAgentStates(INITIAL_AGENT_STATES);
    setActiveTab('investigator');
    setChatMessages([]);
  };

  const handleRestoreSession = (session: SavedSession) => {
    setLanguage(session.language);
    setErrorLog(session.errorLog);
    setSourceCode(session.sourceCode);
    setExtraContext(session.extraContext);
    setResults(session.results);
    setValidationError(null);
    setAgentStates({
      investigator: {
        status: session.results.investigator ? 'completed' : 'idle',
      },
      reproducer: {
        status: session.results.reproducer ? 'completed' : 'idle',
      },
      patcher: {
        status: session.results.patcher ? 'completed' : 'idle',
      },
      tester: {
        status: session.results.tester ? 'completed' : 'idle',
      },
    });
    setActiveTab('investigator');
  };

  const handleClearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const handleStopPipeline = () => {
    abortControllerRef.current?.abort();
    setIsPipelineRunning(false);
    setCurrentStepLabel('');
    setAgentStates((prev) => {
      const copy = { ...prev };
      (Object.keys(copy) as AgentKey[]).forEach((k) => {
        if (copy[k].status === 'running') {
          copy[k] = { status: 'idle' };
        }
      });
      return copy;
    });
  };

  const handleRunPipeline = async () => {
    if (!errorLog.trim() || !sourceCode.trim()) {
      setValidationError(
        'Harap isi Pesan Error / Stacktrace dan Potongan Kode Sumber Terkait terlebih dahulu, atau klik "Muat Contoh Kasus Bug".'
      );
      return;
    }

    setValidationError(null);
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsPipelineRunning(true);
    setResults({});
    setAgentStates({
      investigator: { status: 'idle' },
      reproducer: { status: 'idle' },
      patcher: { status: 'idle' },
      tester: { status: 'idle' },
    });

    const collected: InvestigationResults = {};

    try {
      // Agen 1: Root Cause Investigator
      setActiveTab('investigator');
      setCurrentStepLabel('Agen 1/4: Investigasi akar masalah...');
      setAgentStatus('investigator', { status: 'running' });
      const invRes = await postAgent<RootCauseResult>(
        '/api/agents/investigator',
        { errorLog, sourceCode, language, extraContext },
        controller.signal
      );
      collected.investigator = invRes.result;
      setResults({ ...collected });
      setAgentStatus('investigator', {
        status: 'completed',
        durationMs: invRes.durationMs,
      });

      // Agen 2: Bug Repro Writer
      setActiveTab('reproducer');
      setCurrentStepLabel('Agen 2/4: Menulis skrip reproduksi...');
      setAgentStatus('reproducer', { status: 'running' });
      const reproRes = await postAgent<ReproResult>(
        '/api/agents/reproducer',
        {
          errorLog,
          sourceCode,
          language,
          extraContext,
          rootCause: collected.investigator,
        },
        controller.signal
      );
      collected.reproducer = reproRes.result;
      setResults({ ...collected });
      setAgentStatus('reproducer', {
        status: 'completed',
        durationMs: reproRes.durationMs,
      });

      // Agen 3: Surgical Patch Engineer
      setActiveTab('patcher');
      setCurrentStepLabel('Agen 3/4: Menyusun perbaikan kode...');
      setAgentStatus('patcher', { status: 'running' });
      const patchRes = await postAgent<PatchResult>(
        '/api/agents/patcher',
        {
          errorLog,
          sourceCode,
          language,
          extraContext,
          rootCause: collected.investigator,
          repro: collected.reproducer,
        },
        controller.signal
      );
      collected.patcher = patchRes.result;
      setResults({ ...collected });
      setAgentStatus('patcher', {
        status: 'completed',
        durationMs: patchRes.durationMs,
      });

      // Agen 4: Regression Test Builder
      setActiveTab('tester');
      setCurrentStepLabel('Agen 4/4: Membangun regression test...');
      setAgentStatus('tester', { status: 'running' });
      const testRes = await postAgent<TestSuiteResult>(
        '/api/agents/tester',
        {
          errorLog,
          sourceCode,
          language,
          rootCause: collected.investigator,
          repro: collected.reproducer,
          patch: collected.patcher,
        },
        controller.signal
      );
      collected.tester = testRes.result;
      setResults({ ...collected });
      setAgentStatus('tester', {
        status: 'completed',
        durationMs: testRes.durationMs,
      });

      persistSession(
        collected.investigator?.title || 'Investigasi Bug',
        collected
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Gagal menjalankan pipeline AI.';
      setAgentStates((prev) => {
        const next = { ...prev };
        for (const agent of PIPELINE_AGENTS) {
          if (next[agent.key].status === 'running') {
            next[agent.key] = { status: 'error', error: message };
          }
        }
        return next;
      });
    } finally {
      setIsPipelineRunning(false);
      setCurrentStepLabel('');
    }
  };

  const handleRetryAgent = async (key: AgentKey) => {
    if (!errorLog.trim() || !sourceCode.trim()) return;
    setIsPipelineRunning(true);
    setActiveTab(key);
    setAgentStatus(key, { status: 'running' });
    const meta = PIPELINE_AGENTS.find((a) => a.key === key)!;
    setCurrentStepLabel(`Menjalankan ulang ${meta.title}...`);

    try {
      if (key === 'investigator') {
        const data = await postAgent<RootCauseResult>('/api/agents/investigator', {
          errorLog,
          sourceCode,
          language,
          extraContext,
        });
        setResults((prev) => ({ ...prev, investigator: data.result }));
        setAgentStatus(key, {
          status: 'completed',
          durationMs: data.durationMs,
        });
      } else if (key === 'reproducer') {
        const data = await postAgent<ReproResult>('/api/agents/reproducer', {
          errorLog,
          sourceCode,
          language,
          extraContext,
          rootCause: results.investigator,
        });
        setResults((prev) => ({ ...prev, reproducer: data.result }));
        setAgentStatus(key, {
          status: 'completed',
          durationMs: data.durationMs,
        });
      } else if (key === 'patcher') {
        const data = await postAgent<PatchResult>('/api/agents/patcher', {
          errorLog,
          sourceCode,
          language,
          extraContext,
          rootCause: results.investigator,
          repro: results.reproducer,
        });
        setResults((prev) => ({ ...prev, patcher: data.result }));
        setAgentStatus(key, {
          status: 'completed',
          durationMs: data.durationMs,
        });
      } else if (key === 'tester') {
        const data = await postAgent<TestSuiteResult>('/api/agents/tester', {
          errorLog,
          sourceCode,
          language,
          rootCause: results.investigator,
          repro: results.reproducer,
          patch: results.patcher,
        });
        setResults((prev) => ({ ...prev, tester: data.result }));
        setAgentStatus(key, {
          status: 'completed',
          durationMs: data.durationMs,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menjalankan ulang agen.';
      setAgentStatus(key, { status: 'error', error: msg });
    } finally {
      setIsPipelineRunning(false);
      setCurrentStepLabel('');
    }
  };

  const handleDownloadReport = () => {
    const md = buildMarkdownReport({
      language,
      errorLog,
      sourceCode,
      extraContext,
      results,
    });
    const slug = (results.investigator?.title || 'bughunter-report')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    downloadMarkdownFile(`laporan-perbaikan-${slug || 'bug'}.md`, md);
  };

  const handleSendChat = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: nowTimeLabel(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setIsChatSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          targetAgent: chatTarget,
          history: chatMessages.map((m) => ({
            role: m.role,
            agent: m.agent,
            content: m.content,
          })),
          context: {
            language,
            errorLog,
            sourceCode,
            rootCause: results.investigator,
            repro: results.reproducer,
            patch: results.patcher,
            tests: results.tester,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request gagal (HTTP ${res.status})`);
      }
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          agent: chatTarget,
          content: data.reply,
          timestamp: nowTimeLabel(),
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghubungi agen AI.';
      setChatMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          agent: chatTarget,
          content: msg,
          timestamp: nowTimeLabel(),
          isError: true,
        },
      ]);
    } finally {
      setIsChatSending(false);
    }
  };

  const hasAnyResult = Boolean(
    results.investigator ||
      results.reproducer ||
      results.patcher ||
      results.tester
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#0B1120] text-slate-100">
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B1120]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1520px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#pipeline"
            className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[15px] font-bold tracking-tight text-slate-50"
          >
            <Bug className="h-5 w-5 text-amber-400" />
            <span>BugHunter</span>
          </a>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-slate-400 md:flex">
            <a
              href="#pipeline"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-100"
            >
              Pipeline
            </a>
            <a
              href="#inspeksi"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-100"
            >
              Inspeksi
            </a>
            <a
              href="#diskusi"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-100"
            >
              Diskusi
            </a>
          </nav>

          <button
            type="button"
            onClick={handleDownloadReport}
            disabled={!hasAnyResult}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-emerald-500/50 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh Laporan (.md)</span>
          </button>
        </div>
      </header>

      {/* 4-Agent Sequential Pipeline Visualization */}
      <PipelineBar
        agentStates={agentStates}
        activeTab={activeTab}
        onSelectAgent={setActiveTab}
      />

      {/* Main Split Workspace */}
      <main className="mx-auto grid w-full max-w-[1520px] flex-1 grid-cols-1 lg:grid-cols-[minmax(360px,41%)_1fr]">
        <InputPanel
          language={language}
          errorLog={errorLog}
          sourceCode={sourceCode}
          extraContext={extraContext}
          isRunning={isPipelineRunning}
          currentStepLabel={currentStepLabel}
          validationError={validationError}
          history={history}
          onChangeLanguage={setLanguage}
          onChangeErrorLog={setErrorLog}
          onChangeSourceCode={setSourceCode}
          onChangeExtraContext={setExtraContext}
          onLoadSample={handleLoadSample}
          onRunPipeline={handleRunPipeline}
          onStopPipeline={handleStopPipeline}
          onReset={handleReset}
          onRestoreSession={handleRestoreSession}
          onClearHistory={handleClearHistory}
        />

        <div className="flex min-w-0 flex-col bg-[#0B1120]">
          <SolutionPanel
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            agentStates={agentStates}
            results={results}
            isPipelineRunning={isPipelineRunning}
            hasAnyResult={hasAnyResult}
            onRetryAgent={handleRetryAgent}
            onDownloadReport={handleDownloadReport}
            onLoadDefaultSample={handleLoadDefaultSample}
          />

          <ChatBox
            messages={chatMessages}
            targetAgent={chatTarget}
            isSending={isChatSending}
            onChangeTargetAgent={setChatTarget}
            onSendMessage={handleSendChat}
            onClearMessages={() => setChatMessages([])}
          />
        </div>
      </main>
    </div>
  );
}
