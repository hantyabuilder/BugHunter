import type { InvestigationResults, LanguageOptionId } from '../types';
import { LANGUAGE_OPTIONS } from '../data/samples';

export function buildMarkdownReport(params: {
  language: LanguageOptionId;
  errorLog: string;
  sourceCode: string;
  extraContext?: string;
  results: InvestigationResults;
}): string {
  const { language, errorLog, sourceCode, extraContext, results } = params;
  const langOption = LANGUAGE_OPTIONS.find((l) => l.id === language);
  const langLabel = langOption?.label ?? language;
  const codeLang = langOption?.codeLang ?? 'text';
  const generatedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const sections: string[] = [
    `# Laporan Investigasi Bug — BugHunter Multi-Agent QA & Debugger`,
    ``,
    `- **Tanggal Laporan:** ${generatedAt}`,
    `- **Bahasa / Framework:** ${langLabel}`,
    results.investigator
      ? `- **Judul Bug:** ${results.investigator.title}`
      : '',
    results.investigator
      ? `- **Tingkat Keparahan:** ${results.investigator.severity} (${results.investigator.errorType})`
      : '',
    ``,
    `---`,
    ``,
    `## Laporan Awal`,
    ``,
    `### Pesan Error / Stacktrace`,
    ``,
    '```text',
    errorLog.trim(),
    '```',
    ``,
    `### Potongan Kode Sumber Asli`,
    ``,
    `\`\`\`${codeLang}`,
    sourceCode.trim(),
    '```',
  ];

  if (extraContext?.trim()) {
    sections.push('', '### Konteks Tambahan', '', extraContext.trim());
  }

  if (results.investigator) {
    const r = results.investigator;
    sections.push(
      '',
      '---',
      '',
      '## 1. Analisis Root Cause (Agen 1: Stacktrace & Root Cause Investigator)',
      '',
      `**Ringkasan:** ${r.summary}`,
      '',
      `**Lokasi Penyebab Utama:** \`${r.rootCauseLine}\``,
      '',
      '### Alur Data Pemicu Error',
      ...r.dataFlowSteps.map((step, i) => `${i + 1}. ${step}`),
      '',
      '### Dampak Sampingan',
      ...r.sideEffects.map((item) => `- ${item}`),
      '',
      '### Bedah Teknis',
      '',
      r.technicalBreakdown
    );
    if (r.assumptions.length > 0) {
      sections.push('', '### Asumsi Investigasi', ...r.assumptions.map((a) => `- ${a}`));
    }
  }

  if (results.reproducer) {
    const r = results.reproducer;
    sections.push(
      '',
      '---',
      '',
      '## 2. Skrip Reproduksi Bug (Agen 2: Bug Reproduction Script Writer)',
      '',
      `- **Nama File:** \`${r.filename}\``,
      `- **Perintah Eksekusi:** \`${r.runCommand}\``,
      '',
      r.explanation,
      '',
      `\`\`\`${r.codeLanguage || codeLang}`,
      r.scriptCode.trim(),
      '```',
      '',
      '### Output Kegagalan yang Diharapkan (Sebelum Patch)',
      '',
      '```text',
      r.expectedFailureOutput.trim(),
      '```'
    );
  }

  if (results.patcher) {
    const p = results.patcher;
    sections.push(
      '',
      '---',
      '',
      '## 3. Kode Perbaikan / Patch (Agen 3: Surgical Patch & Code Fix Engineer)',
      '',
      `- **File Target:** \`${p.filename}\``,
      '',
      `**Strategi Patch:** ${p.patchSummary}`,
      '',
      '### Ringkasan Perubahan',
      ...p.diffExplanations.map(
        (d) => `- **${d.section}:** ${d.change} — *${d.reason}*`
      ),
      '',
      '### Unified Diff',
      '',
      '```diff',
      p.unifiedDiff.trim(),
      '```',
      '',
      '### Kode Perbaikan Lengkap',
      '',
      `\`\`\`${p.codeLanguage || codeLang}`,
      p.patchedCode.trim(),
      '```',
      '',
      '### Catatan Keamanan Patch',
      ...p.safetyNotes.map((n) => `- ${n}`)
    );
  }

  if (results.tester) {
    const t = results.tester;
    sections.push(
      '',
      '---',
      '',
      '## 4. Regression & Edge-Case Test Suite (Agen 4)',
      '',
      `- **Nama File:** \`${t.filename}\``,
      `- **Framework:** ${t.framework}`,
      `- **Perintah Eksekusi:** \`${t.runCommand}\``,
      '',
      t.coverageSummary,
      '',
      '### Skenario & Kasus Batas yang Diuji',
      '',
      '| Kategori | Skenario | Verifikasi |',
      '| --- | --- | --- |',
      ...t.edgeCases.map(
        (ec) => `| ${ec.category} | ${ec.name} | ${ec.assertion} |`
      ),
      '',
      '### Kode Test Suite Lengkap',
      '',
      `\`\`\`${t.codeLanguage || codeLang}`,
      t.testSuiteCode.trim(),
      '```'
    );
  }

  return sections.filter((line) => line !== undefined).join('\n');
}

export function downloadMarkdownFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
