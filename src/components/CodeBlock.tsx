import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  maxHeightClass?: string;
  showLineNumbers?: boolean;
  isDiff?: boolean;
}

const KEYWORD_SET = new Set([
  'import',
  'from',
  'export',
  'default',
  'const',
  'let',
  'var',
  'function',
  'async',
  'await',
  'return',
  'if',
  'else',
  'for',
  'of',
  'in',
  'while',
  'switch',
  'case',
  'break',
  'try',
  'catch',
  'finally',
  'throw',
  'new',
  'class',
  'interface',
  'type',
  'extends',
  'implements',
  'private',
  'public',
  'protected',
  'readonly',
  'true',
  'false',
  'null',
  'undefined',
  'def',
  'None',
  'True',
  'False',
  'elif',
  'lambda',
  'with',
  'as',
  'pass',
  'raise',
  'assert',
  'package',
  'func',
  'struct',
  'defer',
  'go',
  'chan',
  'select',
  'map',
  'range',
  'nil',
  'fn',
  'pub',
  'mut',
  'impl',
  'match',
  'Some',
  'Ok',
  'Err',
  'enum',
  'mod',
  'use',
  'namespace',
  'declare',
  'echo',
  'foreach',
  'describe',
  'it',
  'test',
  'expect',
]);

function highlightLine(line: string, lineIdx: number): React.ReactNode {
  const trimmed = line.trimStart();
  if (
    trimmed.startsWith('//') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*')
  ) {
    return (
      <span key={lineIdx} className="text-slate-500 italic">
        {line}
      </span>
    );
  }

  // Tokenize strings, numbers, identifiers, and punctuation safely in JSX
  const tokenRegex =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/.*$|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('//')) {
      nodes.push(
        <span key={partIdx++} className="text-slate-500 italic">
          {token}
        </span>
      );
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith('`')
    ) {
      nodes.push(
        <span key={partIdx++} className="text-emerald-300/90">
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      nodes.push(
        <span key={partIdx++} className="text-amber-300">
          {token}
        </span>
      );
    } else if (KEYWORD_SET.has(token)) {
      nodes.push(
        <span key={partIdx++} className="text-sky-300">
          {token}
        </span>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : ' ';
}

export function CodeBlock({
  code,
  language = 'typescript',
  filename,
  maxHeightClass = 'max-h-[460px]',
  showLineNumbers = true,
  isDiff = false,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const lines = code.replace(/\n$/, '').split('\n');
  const diffMode = isDiff || language === 'diff';

  return (
    <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#090E1A]">
      {(filename || language) && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0F172A]/80 px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2 text-xs text-slate-400">
            <span className="truncate font-mono text-slate-200">
              {filename || language}
            </span>
            {filename && language && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="shrink-0 font-mono text-slate-400">
                  {language}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="shrink-0 font-mono tabular-nums text-slate-500">
              {lines.length} baris
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Salin</span>
              </>
            )}
          </button>
        </div>
      )}

      <div className={`overflow-auto ${maxHeightClass}`}>
        <pre className="py-3 font-mono text-[12.5px] leading-[1.65] text-slate-200">
          {lines.map((line, i) => {
            if (diffMode) {
              let rowClass = 'px-4';
              let textClass = 'text-slate-300';
              if (line.startsWith('+') && !line.startsWith('+++')) {
                rowClass = 'bg-emerald-500/12 px-4';
                textClass = 'text-emerald-200';
              } else if (line.startsWith('-') && !line.startsWith('---')) {
                rowClass = 'bg-rose-500/12 px-4';
                textClass = 'text-rose-200';
              } else if (line.startsWith('@@')) {
                rowClass = 'bg-amber-500/10 px-4';
                textClass = 'text-amber-300';
              } else if (line.startsWith('---') || line.startsWith('+++')) {
                textClass = 'text-slate-400 font-medium';
              }
              return (
                <div key={i} className={`flex whitespace-pre ${rowClass} ${textClass}`}>
                  {showLineNumbers && (
                    <span className="mr-4 inline-block w-7 shrink-0 select-none text-right tabular-nums text-slate-600">
                      {i + 1}
                    </span>
                  )}
                  <span>{line || ' '}</span>
                </div>
              );
            }

            return (
              <div
                key={i}
                className="flex whitespace-pre px-4 transition-colors hover:bg-slate-800/30"
              >
                {showLineNumbers && (
                  <span className="mr-4 inline-block w-7 shrink-0 select-none text-right tabular-nums text-slate-600">
                    {i + 1}
                  </span>
                )}
                <span>{highlightLine(line, i)}</span>
              </div>
            );
          })}
        </pre>
      </div>
    </div>
  );
}
