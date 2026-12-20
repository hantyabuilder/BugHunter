import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquareCode,
  Send,
  Trash2,
} from 'lucide-react';
import type { ChatMessage, ChatTargetAgent } from '../types';
import { MarkdownText } from './MarkdownText';

interface ChatBoxProps {
  messages: ChatMessage[];
  targetAgent: ChatTargetAgent;
  isSending: boolean;
  onChangeTargetAgent: (target: ChatTargetAgent) => void;
  onSendMessage: (text: string) => void;
  onClearMessages: () => void;
}

const AGENT_TARGETS: { id: ChatTargetAgent; label: string }[] = [
  { id: 'all', label: 'Semua Agen' },
  { id: 'investigator', label: 'Agen 1: Root Cause' },
  { id: 'reproducer', label: 'Agen 2: Repro' },
  { id: 'patcher', label: 'Agen 3: Patch' },
  { id: 'tester', label: 'Agen 4: Test' },
];

const QUICK_PROMPTS = [
  'Setelah patch dicoba, muncul error baru — apa penyebabnya?',
  'Tambahkan pengujian untuk input null, undefined, dan array kosong',
  'Bisakah patch dibuat lebih sederhana tanpa mengubah API publik?',
];

export function ChatBox({
  messages,
  targetAgent,
  isSending,
  onChangeTargetAgent,
  onSendMessage,
  onClearMessages,
}: ChatBoxProps) {
  const [draft, setDraft] = useState('');
  const [expanded, setExpanded] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (expanded && messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isSending, expanded]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
    setDraft('');
    setExpanded(true);
    onSendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const targetLabel =
    AGENT_TARGETS.find((a) => a.id === targetAgent)?.label ?? 'Semua Agen';

  return (
    <section
      id="diskusi"
      aria-label="Diskusi Multi-Agent Interaktif"
      className="flex flex-col border-t border-slate-800 bg-[#0D1424]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-2 text-left text-xs font-semibold text-slate-200 hover:text-white"
        >
          <MessageSquareCode className="h-4 w-4 text-amber-400" />
          <span>Diskusi Lanjutan Multi-Agent</span>
          <span className="font-normal text-slate-500">
            · Tempel error lanjutan setelah mencoba patch
          </span>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>

        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" />
              <span>Bersihkan</span>
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="flex flex-col">
          {/* Agent Target Selector */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800/60 px-4 py-2 sm:px-5">
            {AGENT_TARGETS.map((agent) => (
              <button
                key={agent.id}
                type="button"
                onClick={() => onChangeTargetAgent(agent.id)}
                className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  targetAgent === agent.id
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                {agent.label}
              </button>
            ))}
          </div>

          {/* Messages Area */}
          <div className="max-h-72 min-h-[140px] overflow-y-auto px-4 py-3 sm:px-5 space-y-3">
            {messages.length === 0 ? (
              <div className="flex flex-col gap-2 py-1">
                <p className="text-xs text-slate-400">
                  Tanyakan perbaikan lanjutan, optimasi, atau tempel output error baru ke{' '}
                  <span className="font-medium text-slate-200">{targetLabel}</span>.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSending}
                      onClick={() => {
                        setDraft(prompt);
                      }}
                      className="rounded-md border border-slate-800 bg-[#11192B] px-2.5 py-1.5 text-left text-[11.5px] text-slate-300 transition-colors hover:border-amber-500/40 hover:text-amber-200"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const speakerLabel = isUser
                  ? 'Anda'
                  : AGENT_TARGETS.find((a) => a.id === msg.agent)?.label ??
                    'Tim BugHunter';

                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg border px-3.5 py-2.5 ${
                      isUser
                        ? 'ml-6 border-slate-700/80 bg-slate-800/60'
                        : msg.isError
                        ? 'mr-4 border-rose-500/40 bg-rose-500/10'
                        : 'mr-4 border-slate-800 bg-[#0B1120]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`font-semibold ${
                          isUser
                            ? 'text-slate-200'
                            : msg.isError
                            ? 'text-rose-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {speakerLabel}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {msg.timestamp}
                      </span>
                    </div>
                    {isUser ? (
                      <p className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-slate-200">
                        {msg.content}
                      </p>
                    ) : msg.isError ? (
                      <p className="text-xs leading-relaxed text-rose-200">
                        {msg.content}
                      </p>
                    ) : (
                      <MarkdownText content={msg.content} />
                    )}
                  </div>
                );
              })
            )}

            {isSending && (
              <div className="mr-4 flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 text-xs text-amber-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{targetLabel} sedang menyusun jawaban...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 border-t border-slate-800/80 bg-[#090E1A] px-4 py-2.5 sm:px-5"
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending}
              rows={2}
              placeholder="Tempel log error lanjutan setelah patch dicoba atau ajukan pertanyaan ke agen... (Enter untuk kirim, Shift+Enter baris baru)"
              className="flex-1 resize-none rounded-lg border border-slate-700/90 bg-[#0F172A] px-3 py-2 text-[12.5px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-500/70 focus:outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              className="inline-flex h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Kirim</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
