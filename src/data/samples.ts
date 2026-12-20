import type { BugSampleCase, LanguageOption } from '../types';

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'ts-vitest',
    label: 'JavaScript/TypeScript - Vitest',
    shortLabel: 'TS · Vitest',
    codeLang: 'typescript',
    framework: 'Vitest',
  },
  {
    id: 'ts-jest',
    label: 'JavaScript/TypeScript - Jest',
    shortLabel: 'TS · Jest',
    codeLang: 'typescript',
    framework: 'Jest',
  },
  {
    id: 'python-pytest',
    label: 'Python - Pytest',
    shortLabel: 'Python · Pytest',
    codeLang: 'python',
    framework: 'Pytest',
  },
  {
    id: 'go-test',
    label: 'Go - go test',
    shortLabel: 'Go · go test',
    codeLang: 'go',
    framework: 'go test',
  },
  {
    id: 'rust-cargo',
    label: 'Rust - cargo test',
    shortLabel: 'Rust · cargo test',
    codeLang: 'rust',
    framework: 'cargo test',
  },
  {
    id: 'php-phpunit',
    label: 'PHP - PHPUnit',
    shortLabel: 'PHP · PHPUnit',
    codeLang: 'php',
    framework: 'PHPUnit',
  },
];

export const BUG_SAMPLES: BugSampleCase[] = [
  {
    id: 'ts-discount-checkout',
    language: 'ts-vitest',
    title: 'TypeError saat menghitung diskon kupon kadaluwarsa',
    subtitle: 'Null dereference & pembulatan harga negatif di checkout',
    errorLog: `TypeError: Cannot read properties of undefined (reading 'percent')
    at calculateOrderTotal (src/billing/checkout.ts:34:31)
    at processCheckout (src/billing/checkout.ts:52:17)
    at async POST /api/orders (src/routes/orders.ts:19:22)

Konteks tambahan dari QA:
- Terjadi ketika pengguna memasukkan kode kupon yang tidak terdaftar ATAU array items kosong.
- Selain crash TypeError, kupon dengan nominal tetap lebih besar dari subtotal sempat menghasilkan total negatif (-15000).`,
    sourceCode: `export interface CartItem {
  sku: string;
  price: number;
  qty: number;
}

export interface Coupon {
  code: string;
  type: 'percent' | 'fixed';
  percent?: number;
  amount?: number;
  expiresAt: string;
}

const COUPON_DB: Record<string, Coupon> = {
  HEMAT20: { code: 'HEMAT20', type: 'percent', percent: 20, expiresAt: '2027-01-01' },
  POTONG50K: { code: 'POTONG50K', type: 'fixed', amount: 50000, expiresAt: '2027-01-01' },
};

export function calculateOrderTotal(items: CartItem[], couponCode?: string): number {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (!couponCode) {
    return subtotal;
  }

  const normalized = couponCode.trim().toUpperCase();
  const coupon = COUPON_DB[normalized];

  if (coupon.type === 'percent') {
    const discount = Math.round(subtotal * (coupon.percent / 100));
    return subtotal - discount;
  }

  return subtotal - coupon.amount;
}

export async function processCheckout(items: CartItem[], couponCode?: string) {
  const total = calculateOrderTotal(items, couponCode);
  return {
    total,
    currency: 'IDR',
    itemCount: items.reduce((n, item) => n + item.qty, 0),
  };
}`,
    extraContext: 'Node.js 22 · TypeScript strict mode · Mata uang IDR tanpa desimal.',
  },
  {
    id: 'python-mutable-default',
    language: 'python-pytest',
    title: 'Kebocoran hak akses antar pengguna (Mutable Default Argument)',
    subtitle: 'List permissions tercampur antar sesi request',
    errorLog: `AssertionError: assert ['read', 'admin_export', 'read'] == ['read']
  File "tests/test_session.py", line 18, in test_regular_user_permissions
    assert guest_session["permissions"] == ["read"]
E   AssertionError: Guest user unexpectedly received 'admin_export' permission from previous admin call!

Laporan produksi:
User biasa kadang bisa melihat tombol Admin Export setelah request admin diproses pada worker yang sama.`,
    sourceCode: `from datetime import datetime, timezone

def build_user_session(user_id: str, role: str, extra_permissions: list[str] = []):
    base_permissions = extra_permissions
    base_permissions.append("read")

    if role == "admin":
        base_permissions.append("admin_export")
        base_permissions.append("manage_users")

    return {
        "user_id": user_id,
        "role": role,
        "permissions": base_permissions,
        "issued_at": datetime.now(timezone.utc).isoformat(),
    }


def merge_roles(users: list[dict]) -> list[dict]:
    sessions = []
    for user in users:
        sessions.append(build_user_session(user["id"], user["role"]))
    return sessions`,
    extraContext: 'Python 3.12 · FastAPI worker jangka panjang · Bug keamanan prioritas tinggi.',
  },
  {
    id: 'go-nil-pointer-cache',
    language: 'go-test',
    title: 'panic: runtime error: invalid memory address or nil pointer dereference',
    subtitle: 'Dereference pointer hasil lookup map & race condition di cache',
    errorLog: `panic: runtime error: invalid memory address or nil pointer dereference
[signal SIGSEGV: segmentation violation code=0x1 addr=0x0 pc=0x51a9c4]

goroutine 42 [running]:
app/profile.(*ProfileCache).GetDisplayName(0xc00012a180, {0x55a120, 0x9})
        /src/profile/cache.go:29 +0x44
app/profile.HandleGreeting(0xc00012a180, {0x55a120, 0x9})
        /src/profile/cache.go:38 +0x2b

Terjadi saat user belum tersimpan di cache atau saat beberapa goroutine menulis & membaca map secara bersamaan.`,
    sourceCode: `package profile

import "strings"

type UserProfile struct {
	ID          string
	DisplayName string
	Email       string
}

type ProfileCache struct {
	entries map[string]*UserProfile
}

func NewProfileCache() *ProfileCache {
	return &ProfileCache{
		entries: make(map[string]*UserProfile),
	}
}

func (c *ProfileCache) Set(p *UserProfile) {
	c.entries[p.ID] = p
}

func (c *ProfileCache) GetDisplayName(userID string) string {
	profile := c.entries[userID]
	return strings.TrimSpace(profile.DisplayName)
}

func HandleGreeting(cache *ProfileCache, userID string) string {
	name := cache.GetDisplayName(userID)
	if name == "" {
		return "Halo, Pengguna!"
	}
	return "Halo, " + name + "!"
}`,
    extraContext: 'Go 1.23 · Dijalankan dengan go test -race pada HTTP server konkuren.',
  },
  {
    id: 'rust-slice-panic',
    language: 'rust-cargo',
    title: 'Panic index out of bounds saat memotong string UTF-8 & window rata-rata',
    subtitle: 'Byte slicing di karakter multibyte & underflow panjang vektor',
    errorLog: `thread 'analytics::tests::test_moving_avg' panicked at src/analytics.rs:14:9:
attempt to subtract with overflow

thread 'analytics::tests::test_preview' panicked at src/analytics.rs:26:12:
byte index 10 is not a char boundary; it is inside 'é' (bytes 9..11) of "Laporan Café Pagi"`,
    sourceCode: `pub fn moving_average(values: &[f64], window: usize) -> Vec<f64> {
    let mut result = Vec::new();
    for i in 0..=values.len() - window {
        let slice = &values[i..i + window];
        let sum: f64 = slice.iter().sum();
        result.push(sum / window as f64);
    }
    result
}

pub fn truncate_preview(text: &str, max_bytes: usize) -> &str {
    if text.len() <= max_bytes {
        return text;
    }
    &text[..max_bytes]
}`,
    extraContext: 'Rust 1.82 · Input berasal dari teks pengguna (emoji/aksen) dan dataset waktu kosong.',
  },
  {
    id: 'php-invoice-tax',
    language: 'php-phpunit',
    title: 'Undefined array key "tax_rate" & TypeError pada pembagian nol',
    subtitle: 'Fallback key tidak aman dan perhitungan margin rata-rata saat item kosong',
    errorLog: `ErrorException: Undefined array key "tax_rate" in app/Services/InvoiceCalculator.php:21
DivisionByZeroError: Division by zero in app/Services/InvoiceCalculator.php:34

Log API:
POST /v1/invoices gagal 500 ketika klien tidak mengirimkan field opsional tax_rate atau saat invoice draft masih berisi 0 baris item.`,
    sourceCode: `<?php

declare(strict_types=1);

namespace App\\Services;

class InvoiceCalculator
{
    public function summarize(array $payload): array
    {
        $items = $payload['items'];
        $subtotal = 0.0;

        foreach ($items as $item) {
            $subtotal += $item['price'] * $item['qty'];
        }

        $taxRate = $payload['tax_rate'];
        $tax = round($subtotal * ($taxRate / 100), 2);
        $grandTotal = $subtotal + $tax;

        return [
            'subtotal' => $subtotal,
            'tax' => $tax,
            'grand_total' => $grandTotal,
            'average_item_price' => $subtotal / count($items),
        ];
    }
}`,
    extraContext: 'PHP 8.3 · Laravel service class · Pajak default 11% bila tidak dikirim.',
  },
  {
    id: 'ts-jest-stale-promise',
    language: 'ts-jest',
    title: 'UnhandledPromiseRejection & data stale akibat race condition pencarian',
    subtitle: 'Response API lambat menimpa hasil pencarian terbaru',
    errorLog: `FAIL tests/search.test.ts
  ● SearchManager › mengembalikan hasil untuk query terbaru saja
    Expected: "laptop gaming"
    Received: "lap"

Selain itu ketika fetch gagal untuk query pertama, muncul UnhandledPromiseRejection karena error tidak ditangani dengan aman.`,
    sourceCode: `export interface SearchResponse {
  query: string;
  items: string[];
}

export class SearchManager {
  private lastResult: SearchResponse | null = null;
  private onUpdate: (res: SearchResponse) => void;

  constructor(onUpdate: (res: SearchResponse) => void) {
    this.onUpdate = onUpdate;
  }

  async search(query: string, fetcher: (q: string) => Promise<SearchResponse>) {
    const response = await fetcher(query);
    this.lastResult = response;
    this.onUpdate(response);
    return response;
  }

  getLatest() {
    return this.lastResult;
  }
}`,
    extraContext: 'TypeScript + Jest · Simulasi request lambat untuk query awal dan cepat untuk query terbaru.',
  },
];
