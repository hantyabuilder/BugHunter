import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const MODEL_NAME = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const MAX_RETRIES = 2;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHttpErrorInfo(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = raw.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        'GEMINI_API_KEY belum tersedia di environment server. Pastikan API key sudah dikonfigurasi di panel Settings > Secrets.',
    };
  }

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'API key tidak valid atau tidak memiliki izin akses Gemini API. Periksa kembali API key Anda di panel Settings > Secrets.',
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Batas kuota Gemini API tercapai (429). Tunggu beberapa saat atau gunakan API key dengan tier lebih tinggi di Settings > Secrets.',
    };
  }

  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      message: `Model ${MODEL_NAME} tidak ditemukan pada endpoint API (${raw}).`,
    };
  }

  return {
    status: 500,
    message: raw || 'Terjadi kesalahan saat berkomunikasi dengan Gemini API.',
  };
}

function isRetryableError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return raw.includes('503') || raw.includes('502') || raw.includes('504') || raw.includes('timeout') || raw.includes('econnreset');
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    throw new Error('Model mengembalikan respons kosong.');
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // Strip markdown fences if model unexpectedly wrapped JSON
    const cleaned = trimmed
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    return JSON.parse(cleaned) as T;
  }
}

async function callStructuredAgent<T>(params: {
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: params.input,
        system_instruction: params.systemInstruction,
        generation_config: params.thinkingLevel
          ? { thinking_level: params.thinkingLevel }
          : undefined,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      });
      return parseJsonResponse<T>(interaction.output_text);
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES && isRetryableError(err)) {
        await sleep(600 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

const LANGUAGE_LABELS: Record<string, string> = {
  'ts-vitest': 'JavaScript/TypeScript dengan Vitest',
  'ts-jest': 'JavaScript/TypeScript dengan Jest',
  'python-pytest': 'Python dengan Pytest',
  'go-test': 'Go dengan go test',
  'rust-cargo': 'Rust dengan cargo test',
  'php-phpunit': 'PHP dengan PHPUnit',
};

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: MODEL_NAME, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

// Agen 1: Stacktrace & Root Cause Investigator
app.post('/api/agents/investigator', async (req, res) => {
  const { errorLog, sourceCode, language, extraContext } = req.body ?? {};
  if (!errorLog?.trim() || !sourceCode?.trim()) {
    res.status(400).json({ error: 'Pesan error/stacktrace dan potongan kode sumber wajib diisi.' });
    return;
  }

  const langLabel = LANGUAGE_LABELS[language] ?? String(language || 'JavaScript/TypeScript');
  const start = Date.now();

  try {
    const result = await callStructuredAgent({
      thinkingLevel: 'medium',
      systemInstruction: `Anda adalah Agen 1: Stacktrace & Root Cause Investigator (Penyelidik Akar Masalah) senior di tim QA & Software Engineering.
Tugas Anda:
1. Bedah pesan error, stacktrace, atau deskripsi perilaku aneh bersama potongan kode sumber.
2. Temukan baris penyebab pasti kegagalan (Root Cause), kondisi pemicu, alur data langkah demi langkah yang menghasilkan error, dan dampak sampingannya ke bagian sistem lain.
3. Tulis SEMUA penjelasan dalam Bahasa Indonesia yang jelas, presisi, teknis namun mudah dipahami developer. Istilah teknis/nama fungsi/kode tetap gunakan bentuk aslinya.
4. Hindari basa-basi dan jangan mengarang kode atau file yang tidak diberikan pengguna — nyatakan asumsi secara eksplisit jika ada bagian kode eksternal yang terpotong.`,
      input: `Bahasa / Framework Pengujian: ${langLabel}

=== PESAN ERROR / STACKTRACE / DESKRIPSI BUG ===
${errorLog}

=== POTONGAN KODE SUMBER TERKAIT ===
${sourceCode}
${extraContext?.trim() ? `\n=== KONTEKS TAMBAHAN ===\n${extraContext.trim()}\n` : ''}
Lakukan investigasi akar masalah secara menyeluruh dan kembalikan output JSON sesuai skema.`,
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Judul singkat masalah/bug (maks 10 kata)' },
          severity: {
            type: 'string',
            enum: ['Kritis', 'Tinggi', 'Sedang', 'Rendah'],
            description: 'Tingkat keparahan bug berdasarkan dampak runtime/data',
          },
          errorType: { type: 'string', description: 'Tipe error spesifik (contoh: TypeError, Nil Pointer Dereference, Race Condition)' },
          rootCauseLine: { type: 'string', description: 'Nomor baris dan kutipan ekspresi pemicu utama' },
          summary: { type: 'string', description: 'Ringkasan padat akar masalah (2-3 kalimat)' },
          dataFlowSteps: {
            type: 'array',
            items: { type: 'string' },
            description: 'Urutan langkah alur eksekusi & data yang memicu bug (3-6 langkah)',
          },
          sideEffects: {
            type: 'array',
            items: { type: 'string' },
            description: 'Dampak sampingan ke fungsi/state/data lain jika bug tidak diperbaiki (2-4 poin)',
          },
          technicalBreakdown: {
            type: 'string',
            description: 'Penjelasan teknis mendalam langkah demi langkah dalam format Markdown rapi (tanpa blok header # raksasa, gunakan ### jika perlu)',
          },
          assumptions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Asumsi singkat jika ada konteks eksternal yang tidak disertakan',
          },
        },
        required: [
          'title',
          'severity',
          'errorType',
          'rootCauseLine',
          'summary',
          'dataFlowSteps',
          'sideEffects',
          'technicalBreakdown',
          'assumptions',
        ],
      },
    });

    res.json({ result, durationMs: Date.now() - start });
  } catch (err) {
    const info = getHttpErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Agen 2: Bug Reproduction Script Writer
app.post('/api/agents/reproducer', async (req, res) => {
  const { errorLog, sourceCode, language, extraContext, rootCause } = req.body ?? {};
  if (!errorLog?.trim() || !sourceCode?.trim() || !rootCause) {
    res.status(400).json({ error: 'Data investigasi Agen 1, error log, dan kode sumber diperlukan.' });
    return;
  }

  const langLabel = LANGUAGE_LABELS[language] ?? String(language || 'JavaScript/TypeScript');
  const start = Date.now();

  try {
    const result = await callStructuredAgent({
      thinkingLevel: 'medium',
      systemInstruction: `Anda adalah Agen 2: Bug Reproduction Script Writer (Pembuat Skrip Reproduksi Bug).
Tugas Anda:
1. Tulis Minimal Reproducible Example (MRE) / failing test yang ringkas, terisolasi, dan siap dijalankan menggunakan framework pengujian yang dipilih pengguna.
2. Skrip ini harus SECARA KHUSUS memicu ulang bug yang ditemukan oleh Agen 1 sehingga developer melihat pengujian GAGAL sebelum patch diterapkan, lalu LULUS setelah patch diterapkan.
3. Sertakan mock/stub minimal jika kode bergantung pada I/O eksternal, API, atau database.
4. Gunakan komentar kode secukupnya yang jelas dan semua penjelasan naratif dalam Bahasa Indonesia.`,
      input: `Bahasa / Framework Pengujian: ${langLabel}

=== HASIL INVESTIGASI AGEN 1 ===
Judul Bug: ${rootCause.title}
Tipe Error: ${rootCause.errorType}
Baris Pemicu: ${rootCause.rootCauseLine}
Ringkasan: ${rootCause.summary}
Alur Pemicu:
${(rootCause.dataFlowSteps || []).map((s: string, i: number) => `${i + 1}. ${s}`).join('\n')}

=== PESAN ERROR / STACKTRACE ASLI ===
${errorLog}

=== POTONGAN KODE SUMBER ===
${sourceCode}
${extraContext?.trim() ? `\n=== KONTEKS TAMBAHAN ===\n${extraContext.trim()}\n` : ''}
Buat skrip reproduksi bug minimal yang langsung bisa dijalankan.`,
      schema: {
        type: 'object',
        properties: {
          filename: { type: 'string', description: 'Nama file yang disarankan, contoh: repro_bug.test.ts' },
          codeLanguage: { type: 'string', description: 'Bahasa kode untuk syntax highlight: typescript, python, go, rust, php' },
          runCommand: { type: 'string', description: 'Perintah terminal siap jalankan' },
          explanation: { type: 'string', description: 'Penjelasan ringkas skenario reproduksi dan mengapa test gagal sebelum patch' },
          prerequisites: {
            type: 'array',
            items: { type: 'string' },
            description: 'Prasyarat singkat atau catatan import yang perlu disesuaikan',
          },
          scriptCode: { type: 'string', description: 'Kode lengkap skrip reproduksi minimal siap dijalankan' },
          expectedFailureOutput: { type: 'string', description: 'Contoh output kegagalan yang diharapkan saat skrip dijalankan sebelum patch' },
        },
        required: [
          'filename',
          'codeLanguage',
          'runCommand',
          'explanation',
          'prerequisites',
          'scriptCode',
          'expectedFailureOutput',
        ],
      },
    });

    res.json({ result, durationMs: Date.now() - start });
  } catch (err) {
    const info = getHttpErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Agen 3: Surgical Patch & Code Fix Engineer
app.post('/api/agents/patcher', async (req, res) => {
  const { errorLog, sourceCode, language, extraContext, rootCause, repro } = req.body ?? {};
  if (!errorLog?.trim() || !sourceCode?.trim() || !rootCause) {
    res.status(400).json({ error: 'Data investigasi Agen 1, error log, dan kode sumber diperlukan.' });
    return;
  }

  const langLabel = LANGUAGE_LABELS[language] ?? String(language || 'JavaScript/TypeScript');
  const start = Date.now();

  try {
    const result = await callStructuredAgent({
      thinkingLevel: 'medium',
      systemInstruction: `Anda adalah Agen 3: Surgical Patch & Code Fix Engineer (Insinyur Perbaikan Kode).
Tugas Anda:
1. Tulis perbaikan kode (patch) yang presisi, minimal, aman, idiomatik, dan bersih untuk memperbaiki akar masalah dari Agen 1 tanpa merusak kontrak API atau fungsi lain di sekitarnya.
2. Berikan kode perbaikan LENGKAP (siap salin menggantikan potongan kode sumber asli) DAN unified diff yang akurat (menggunakan awalan +, -, @@).
3. Jelaskan setiap perubahan secara spesifik (baris/bagian yang diubah, alasan perubahan, dan bagaimana perubahan mencegah bug terulang).
4. Semua narasi penjelasan wajib dalam Bahasa Indonesia.`,
      input: `Bahasa / Framework Pengujian: ${langLabel}

=== HASIL INVESTIGASI AGEN 1 ===
Judul Bug: ${rootCause.title}
Baris Pemicu: ${rootCause.rootCauseLine}
Ringkasan: ${rootCause.summary}
Dampak Sampingan: ${(rootCause.sideEffects || []).join('; ')}

=== SKRIP REPRODUKSI AGEN 2 ===
File: ${repro?.filename ?? '-'}
Penjelasan: ${repro?.explanation ?? '-'}

=== PESAN ERROR / STACKTRACE ===
${errorLog}

=== POTONGAN KODE SUMBER ASLI ===
${sourceCode}
${extraContext?.trim() ? `\n=== KONTEKS TAMBAHAN ===\n${extraContext.trim()}\n` : ''}
Susun patch bedah presisi yang mempertahankan kompatibilitas API yang ada.`,
      schema: {
        type: 'object',
        properties: {
          filename: { type: 'string', description: 'Nama file target patch yang disarankan' },
          codeLanguage: { type: 'string', description: 'Bahasa kode: typescript, python, go, rust, php' },
          patchSummary: { type: 'string', description: 'Ringkasan padat strategi perbaikan yang diterapkan' },
          patchedCode: { type: 'string', description: 'Kode sumber lengkap setelah diperbaiki' },
          unifiedDiff: { type: 'string', description: 'Perbedaan kode dalam format unified diff (---, +++, @@, -, +)' },
          diffExplanations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                section: { type: 'string', description: 'Nama fungsi atau area baris yang diubah' },
                change: { type: 'string', description: 'Apa yang diubah' },
                reason: { type: 'string', description: 'Mengapa perubahan ini menyelesaikan akar masalah secara aman' },
              },
              required: ['section', 'change', 'reason'],
            },
            description: 'Daftar penjelasan per perubahan kode',
          },
          safetyNotes: {
            type: 'array',
            items: { type: 'string' },
            description: 'Jaminan keamanan patch dan hal yang perlu dicek saat code review / deploy',
          },
        },
        required: [
          'filename',
          'codeLanguage',
          'patchSummary',
          'patchedCode',
          'unifiedDiff',
          'diffExplanations',
          'safetyNotes',
        ],
      },
    });

    res.json({ result, durationMs: Date.now() - start });
  } catch (err) {
    const info = getHttpErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Agen 4: Regression & Edge-Case Test Suite Builder
app.post('/api/agents/tester', async (req, res) => {
  const { errorLog, sourceCode, language, rootCause, repro, patch } = req.body ?? {};
  if (!sourceCode?.trim() || !rootCause || !patch) {
    res.status(400).json({ error: 'Hasil Agen 1 dan Agen 3 diperlukan untuk menyusun test suite.' });
    return;
  }

  const langLabel = LANGUAGE_LABELS[language] ?? String(language || 'JavaScript/TypeScript');
  const start = Date.now();

  try {
    const result = await callStructuredAgent({
      thinkingLevel: 'medium',
      systemInstruction: `Anda adalah Agen 4: Regression & Edge-Case Test Suite Builder (Pembuat Pengujian Regresi).
Tugas Anda:
1. Susun file test suite otomatis lengkap siap pakai menggunakan framework standar yang dipilih (${langLabel}).
2. Wajib mencakup:
   - Happy path (perilaku normal tetap bekerja setelah patch)
   - Regression test (memastikan bug spesifik dari Agen 1 tidak pernah muncul lagi)
   - Edge cases (null/undefined/None/nil, koleksi kosong, batas angka, input tidak valid, kondisi async/concurrency bila relevan).
3. Pastikan test suite bersih, terstruktur rapi, idiomatik, dan assertion-nya ketat.
4. Semua narasi penjelasan wajib dalam Bahasa Indonesia.`,
      input: `Bahasa / Framework Pengujian: ${langLabel}

=== RINGKASAN BUG (AGEN 1) ===
${rootCause.title} — ${rootCause.summary}

=== REPRO AWAL (AGEN 2) ===
${repro?.explanation ?? '-'}

=== KODE PERBAIKAN (AGEN 3) ===
${patch.patchedCode}

=== RINGKASAN PATCH ===
${patch.patchSummary}

Susun test suite regresi dan kasus batas lengkap.`,
      schema: {
        type: 'object',
        properties: {
          filename: { type: 'string', description: 'Nama file test suite yang direkomendasikan' },
          framework: { type: 'string', description: 'Nama framework pengujian, contoh: Vitest, Jest, Pytest, go test, cargo test, PHPUnit' },
          codeLanguage: { type: 'string', description: 'Bahasa kode: typescript, python, go, rust, php' },
          runCommand: { type: 'string', description: 'Perintah menjalankan test suite' },
          coverageSummary: { type: 'string', description: 'Ringkasan cakupan pengujian yang dibangun' },
          edgeCases: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Nama skenario pengujian' },
                category: { type: 'string', description: 'Kategori: Regresi, Happy Path, atau Kasus Batas' },
                assertion: { type: 'string', description: 'Hasil yang diverifikasi' },
              },
              required: ['name', 'category', 'assertion'],
            },
            description: 'Daftar skenario test yang tercakup (5-8 skenario)',
          },
          testSuiteCode: { type: 'string', description: 'Kode lengkap file test suite otomatis siap pakai' },
        },
        required: [
          'filename',
          'framework',
          'codeLanguage',
          'runCommand',
          'coverageSummary',
          'edgeCases',
          'testSuiteCode',
        ],
      },
    });

    res.json({ result, durationMs: Date.now() - start });
  } catch (err) {
    const info = getHttpErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Interactive Multi-Agent Follow-Up Chat
app.post('/api/chat', async (req, res) => {
  const { message, targetAgent, history, context } = req.body ?? {};
  if (!message?.trim()) {
    res.status(400).json({ error: 'Pesan diskusi tidak boleh kosong.' });
    return;
  }

  const personaMap: Record<string, string> = {
    all: 'Tim QA Multi-Agent BugHunter (menggabungkan keahlian Root Cause Investigator, Bug Reproducer, Surgical Patch Engineer, dan Regression Test Builder)',
    investigator: 'Agen 1: Stacktrace & Root Cause Investigator (fokus pada analisis log, alur data, dan akar masalah)',
    reproducer: 'Agen 2: Bug Reproduction Script Writer (fokus pada skrip MRE, isolasi bug, dan mocking)',
    patcher: 'Agen 3: Surgical Patch & Code Fix Engineer (fokus pada perbaikan kode minimal, diff, dan keamanan patch)',
    tester: 'Agen 4: Regression & Edge-Case Test Suite Builder (fokus pada unit/integration test dan cakupan kasus batas)',
  };

  const selectedPersona = personaMap[String(targetAgent)] ?? personaMap.all;
  const langLabel = LANGUAGE_LABELS[context?.language] ?? String(context?.language || 'Umum');

  const contextSummary = [
    `Bahasa/Framework: ${langLabel}`,
    context?.errorLog ? `Error Awal:\n${String(context.errorLog).slice(0, 2500)}` : '',
    context?.sourceCode ? `Kode Sumber Awal:\n${String(context.sourceCode).slice(0, 3500)}` : '',
    context?.rootCause
      ? `Temuan Agen 1 (${context.rootCause.title}): ${context.rootCause.summary} | Baris: ${context.rootCause.rootCauseLine}`
      : '',
    context?.patch
      ? `Patch Agen 3 (${context.patch.filename}): ${context.patch.patchSummary}\n${String(context.patch.patchedCode || '').slice(0, 3000)}`
      : '',
    context?.repro
      ? `Repro Agen 2 (${context.repro.filename}): ${context.repro.runCommand}`
      : '',
    context?.tests
      ? `Test Suite Agen 4 (${context.tests.filename}): ${context.tests.coverageSummary}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const formattedHistory = Array.isArray(history)
    ? history
        .slice(-10)
        .map((m: { role?: string; content?: string; agent?: string }) => {
          const speaker = m.role === 'user' ? 'Developer' : `Asisten (${m.agent || 'all'})`;
          return `${speaker}: ${String(m.content || '').slice(0, 2500)}`;
        })
        .join('\n\n')
    : '';

  const systemInstruction = `Anda adalah ${selectedPersona} di dalam aplikasi BugHunter Multi-Agent QA & Debugger.
Panduan menjawab:
- Gunakan Bahasa Indonesia yang jelas, ringkas, langsung ke solusi teknis.
- Jika developer menempelkan error lanjutan setelah patch dicoba, analisis mengapa error baru tersebut muncul dibanding patch sebelumnya lalu berikan perbaikan kode yang presisi.
- Gunakan blok kode berpagar Markdown (contoh: \`\`\`typescript ... \`\`\`) untuk potongan kode atau perintah terminal.
- Jangan berhalusinasi tentang file yang tidak ada; minta detail tambahan bila benar-benar diperlukan.`;

  const promptInput = `${contextSummary ? `=== KONTEKS INVESTIGASI SAAT INI ===\n${contextSummary}\n\n` : ''}${
    formattedHistory ? `=== RIWAYAT DISKUSI ===\n${formattedHistory}\n\n` : ''
  }=== PESAN TERBARU DEVELOPER ===\n${message.trim()}`;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: promptInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'medium' },
      store: false,
    });

    const reply = (interaction.output_text ?? '').trim();
    if (!reply) {
      res.status(502).json({ error: 'Model tidak menghasilkan balasan teks.' });
      return;
    }
    res.json({ reply });
  } catch (err) {
    const info = getHttpErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BugHunter server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
