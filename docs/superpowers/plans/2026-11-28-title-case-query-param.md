# `?case=title` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambah parameter opt-in `case=title` pada `/api/sekolah` yang mengubah teks HURUF BESAR dari upstream Dapodik menjadi Title Case yang wajar, tanpa mengubah response default.

**Architecture:** Satu modul murni `lib/title-case.mjs` yang mengekspor `toTitleCase(str)` (level string) dan `transformCase(value)` (level JSON rekursif dengan blocklist key). `api/sekolah.js` hanya membaca `case`, memvalidasi, dan memanggil `transformCase` sebelum `res.json`.

**Tech Stack:** Node.js 24, ESM, `node:test` + `node:assert/strict`. Tanpa dependency baru.

**Spec:** `docs/superpowers/specs/2026-11-28-title-case-query-param-design.md`

## Global Constraints

- Tanpa dependency baru. Tanpa perubahan pada `index.html`, `.env.example`, `.gitignore`.
- Response default (`case` tidak dikirim) harus **byte-identik** dengan perilaku sekarang.
- `case` hanya menerima `title`. Nilai lain â†’ `400 { "error": "Nilai 'case' tidak didukung. Gunakan 'title'." }`.
- Tidak deploy, tidak push tanpa izin eksplisit.
- Nama file helper: `lib/title-case.mjs`. Nama test: `test/title-case.test.mjs`, `test/sekolah-handler.test.mjs`.
- Semua string contoh di test diambil **verbatim** dari response upstream asli, bukan dikarang.

## Review Focus

1. **String yang sudah punya huruf kecil** (email, `website`, UUID, ISO date) â€” harus tidak berubah sama sekali. Salah satu kegagalan paling merusak karena data kontak sekolah jadi rusak.
2. **Angka Romawi di nama** (`DESA AORNAKAN II`) â€” kalau jadi `Ii`, nama wilayah salah dan sulit dideteksi.
3. **Rentetan huruf yang menempel tanda baca** (`KEL.TELAGA`, `(KHUSUS AUTIS)`, `AR-RIDHO`, `RT/RW`) â€” transformasi per-kata akan merusaknya jadi `Kel.telaga`, `(khusus`.
4. **Singkatan yang belum ada di kamus** (`SIT`, `HIN`) â€” akan jadi `Sit`, `Hin`. Diterima sebagai batasan, tapi harus dikunci test supaya perilakunya disadari, bukan kejutan.
5. **Nilai non-string dan kosong** (`""`, `"-"`, `6`, `null`, `-6.8748`) dan response `search` berbentuk `{ data: [...] }` â€” harus lewat tanpa error dan tanpa perubahan.

---

### Task 1: `toTitleCase` + `transformCase` di `lib/title-case.mjs`

**Files:**
- Create: `lib/title-case.mjs`
- Create: `test/title-case.test.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: tidak ada.
- Produces:
  - `export const ACRONYMS: Set<string>`
  - `export const LOWERCASE_WORDS: Set<string>`
  - `export const NEVER_TOUCH_KEYS: Set<string>`
  - `export function isProtectedKey(key: string): boolean`
  - `export function toTitleCase(str: string): string`
  - `export function transformCase(value: unknown): unknown`

- [ ] **Step 1: Ubah `package.json`**

Set isi menjadi:

```json
{
  "name": "api-proxy",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test"
  }
}
```

`"type": "module"` diperlukan karena `api/sekolah.js` sudah memakai sintaks ESM; tanpa itu `node --test` tidak bisa mengimpornya. Ini tidak mengubah route Vercel.

- [ ] **Step 2: Tulis test yang gagal**

Buat `test/title-case.test.mjs`:

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { toTitleCase } from "../lib/title-case.mjs";

test("nama sekolah dengan singkatan", () => {
  assert.equal(toTitleCase("SMP NEGERI 1 BREBES"), "SMP Negeri 1 Brebes");
  assert.equal(toTitleCase("SMAN 1 KASIMBAR"), "SMAN 1 Kasimbar");
  assert.equal(toTitleCase("MTSN 1 KOTA BANJAR"), "MTSN 1 Kota Banjar");
  assert.equal(toTitleCase("KB DHARMA WANITA PERSATUAN MTSN"), "KB Dharma Wanita Persatuan MTSN");
});

test("singkatan administratif jadi title case", () => {
  assert.equal(toTitleCase("KAB. BREBES"), "Kab. Brebes");
  assert.equal(toTitleCase("PROV. JAWA TENGAH"), "Prov. Jawa Tengah");
  assert.equal(toTitleCase("KEC. BREBES"), "Kec. Brebes");
  assert.equal(toTitleCase("JL. JEND. SUDIRMAN NO.175"), "Jl. Jend. Sudirman No.175");
  assert.equal(toTitleCase("JALAN CEMARA NO 7"), "Jalan Cemara No 7");
});

test("RT dan RW tetap uppercase", () => {
  assert.equal(
    toTitleCase("JL. TELAGA INTAN RT.31 RW.03 NO.01 KEL.TELAGA BIRU KEC.BANJARMASIN BARA"),
    "Jl. Telaga Intan RT.31 RW.03 No.01 Kel.Telaga Biru Kec.Banjarmasin Bara"
  );
});

test("angka romawi tetap uppercase", () => {
  assert.equal(toTitleCase("DESA AORNAKAN II"), "Desa Aornakan II");
  assert.equal(toTitleCase("JALAN SINGA LINGKUNGAN II"), "Jalan Singa Lingkungan II");
  assert.equal(toTitleCase("DUSUN VII"), "Dusun VII");
});

test("tanda baca menempel tidak merusak", () => {
  assert.equal(toTitleCase("MA AR-RIDHO"), "MA Ar-Ridho");
  assert.equal(toTitleCase("JALAN TAKENGON-ISAQ KM.8"), "Jalan Takengon-Isaq Km.8");
  assert.equal(
    toTitleCase("SLB (KHUSUS AUTIS) AGCA CENTER MANADO"),
    "SLB (Khusus Autis) Agca Center Manado"
  );
  assert.equal(toTitleCase("KP. CIKUPA RT/RW 02/04"), "Kp. Cikupa RT/RW 02/04");
});

test("kata sambung tetap lowercase kecuali di awal", () => {
  assert.equal(
    toTitleCase("KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH"),
    "Kementerian Pendidikan Dasar dan Menengah"
  );
  assert.equal(toTitleCase("PENDIDIKAN UMUM"), "Pendidikan Umum");
  assert.equal(toTitleCase("DAN"), "Dan");
});

test("gelar dan jalan tetap uppercase", () => {
  assert.equal(toTitleCase("JL KH. AHMAD DAHLAN"), "Jl KH. Ahmad Dahlan");
  assert.equal(toTitleCase("JL. MT. HARYONO RT. 002"), "Jl. MT. Haryono RT. 002");
});

test("string yang sudah punya huruf kecil tidak diubah", () => {
  assert.equal(toTitleCase("smpnegeri1brebes@gmail.com"), "smpnegeri1brebes@gmail.com");
  assert.equal(toTitleCase("http://www.smpnegeri1brebes.sch.id"), "http://www.smpnegeri1brebes.sch.id");
  assert.equal(toTitleCase("00036b5a-2df5-e011-8efc-c9d8e662fb1c"), "00036b5a-2df5-e011-8efc-c9d8e662fb1c");
  assert.equal(toTitleCase("2026-10-29T17:06:53.819Z"), "2026-10-29T17:06:53.819Z");
});

test("singkatan di luar kamus ikut jadi title case (batasan yang disadari)", () => {
  assert.equal(toTitleCase("SEKOLAH DASAR ISLAM TERPADU (SDIT) QAUMAN"), "Sekolah Dasar Islam Terpadu (SDIT) Qauman");
  assert.equal(toTitleCase("YAYASAN SIT AL HIKMAH"), "Yayasan Sit Al Hikmah");
});

test("string tanpa huruf besar tidak diubah", () => {
  assert.equal(toTitleCase(""), "");
  assert.equal(toTitleCase("-"), "-");
  assert.equal(toTitleCase("20326575"), "20326575");
  assert.equal(toTitleCase("032917AI"), "032917AI");
});
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run: `npm test`
Expected: FAIL â€” `Cannot find module '../lib/title-case.mjs'`.

- [ ] **Step 4: Implementasi `toTitleCase` di `lib/title-case.mjs`**

Isi modul (algoritma ini tidak ditentukan oleh signature, jadi ditulis lengkap):

```js
export const ACRONYMS = new Set([
  // pendidikan
  "SD", "SMP", "SMA", "SMK", "SLB", "MI", "MTS", "MTSN", "MIN", "MAN",
  "MA", "MAK", "SMAN", "SMKN", "SMPN", "SDN", "SLBN", "TK", "PAUD", "KB",
  "TPA", "RA", "SDIT", "SMPIT", "SMAIT", "SKB", "PKBM",
  // wilayah & alamat
  "RT", "RW",
  // teknis
  "PLN", "GENSET", "BROADBAND", "ADSL", "VSAT", "FIBER",
  // institusi
  "UPTD", "UPT", "BKK", "PKK",
  // gelar / nama jalan
  "KH", "HJ", "DR", "IR", "MT",
  // angka romawi
  "II", "III", "IV", "VI", "VII", "VIII", "IX", "X", "XI", "XII",
  "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
]);

export const LOWERCASE_WORDS = new Set([
  "dan", "atau", "di", "ke", "dari", "pada", "untuk",
  "dengan", "dalam", "yang", "serta", "oleh",
]);

export function toTitleCase(str) {
  if (typeof str !== "string") return str;
  if (!/[A-Z]/.test(str)) return str;
  if (/[a-z]/.test(str)) return str;

  let seenFirstRun = false;
  return str.replace(/[A-Za-z]+/g, (run) => {
    const isFirstRun = !seenFirstRun;
    seenFirstRun = true;

    if (ACRONYMS.has(run)) return run;
    if (run.length === 1) return run;

    const lower = run.toLowerCase();
    if (!isFirstRun && LOWERCASE_WORDS.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}
```

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `npm test`
Expected: PASS, 9 test, 0 fail.

- [ ] **Step 6: Commit**

```bash
git add package.json lib/title-case.mjs test/title-case.test.mjs
git commit -m "feat(lib): add toTitleCase for Dapodik all-caps text"
```

---

### Task 2: `transformCase` + blocklist key

**Files:**
- Modify: `lib/title-case.mjs`
- Modify: `test/title-case.test.mjs`

**Interfaces:**
- Consumes: `toTitleCase(str)` dari Task 1.
- Produces: `isProtectedKey(key: string): boolean`, `NEVER_TOUCH_KEYS: Set<string>`, `transformCase(value: unknown): unknown`.

- [ ] **Step 1: Tambah test yang gagal**

Tambahkan ke `test/title-case.test.mjs`:

```js
import { transformCase, isProtectedKey } from "../lib/title-case.mjs";

test("key terblokir tidak diubah", () => {
  for (const key of [
    "npsn", "satuanPendidikanId", "yayasanId", "npyp", "kodeWilayah",
    "kodeKabupaten", "kodeProvinsiDagri", "email", "website", "nomorTelepon",
    "nomorFax", "akreditasi", "tanggalSkPendirian", "lintang", "bujur",
    "rt", "rw", "lastUpdatedAt",
  ]) {
    assert.equal(isProtectedKey(key), true, key);
  }
  assert.equal(isProtectedKey("nama"), false);
  assert.equal(isProtectedKey("namaKabupaten"), false);
  assert.equal(isProtectedKey("statusSatuanPendidikan"), false);
});

test("transformCase pada objek nested", () => {
  const input = {
    satuanPendidikan: { nama: "SMP NEGERI 1 BREBES", npsn: "20326575", rt: 6, akreditasi: "A" },
    meta: { lastUpdatedAt: "2026-10-29T17:06:53.819Z" },
  };
  assert.deepEqual(transformCase(input), {
    satuanPendidikan: { nama: "SMP Negeri 1 Brebes", npsn: "20326575", rt: 6, akreditasi: "A" },
    meta: { lastUpdatedAt: "2026-10-29T17:06:53.819Z" },
  });
});

test("transformCase pada array response search", () => {
  const input = { data: [{ nama: "SMP NEGERI 1 PAGUYANGAN", alamatJalan: "JALAN RAYA PAGOJENGAN NO. 1" }] };
  assert.deepEqual(transformCase(input), {
    data: [{ nama: "SMP Negeri 1 Paguyangan", alamatJalan: "Jalan Raya Pagojengan No. 1" }],
  });
});

test("transformCase membiarkan non-string dan tidak memutasi input", () => {
  const input = { luasTanahMilik: 3491, lintang: -6.8748, kosong: "", strip: "-", nol: null };
  const snapshot = JSON.parse(JSON.stringify(input));
  assert.deepEqual(transformCase(input), input);
  assert.deepEqual(input, snapshot);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `npm test`
Expected: FAIL â€” `transformCase` / `isProtectedKey` bukan export.

- [ ] **Step 3: Implementasi di `lib/title-case.mjs`**

Tambahkan:

```js
export const NEVER_TOUCH_KEYS = new Set([
  "npsn", "satuanPendidikanId", "yayasanId", "npyp",
  "email", "website", "nomorTelepon", "nomorFax", "akreditasi",
  "lintang", "bujur", "rt", "rw", "lastUpdatedAt",
]);

export function isProtectedKey(key) {
  return (
    NEVER_TOUCH_KEYS.has(key) ||
    key.startsWith("kode") ||
    key.startsWith("tanggal") ||
    key.endsWith("Id")
  );
}

export function transformCase(value) {
  if (Array.isArray(value)) return value.map(transformCase);
  if (value !== null && typeof value === "object") {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = isProtectedKey(key) ? val : transformCase(val);
    }
    return out;
  }
  return toTitleCase(value);
}
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `npm test`
Expected: PASS, 13 test, 0 fail.

- [ ] **Step 5: Commit**

```bash
git add lib/title-case.mjs test/title-case.test.mjs
git commit -m "feat(lib): add recursive transformCase with key blocklist"
```

---

### Task 3: Parameter `case` di handler `api/sekolah.js`

**Files:**
- Modify: `api/sekolah.js`
- Create: `test/sekolah-handler.test.mjs`

**Interfaces:**
- Consumes: `transformCase(value)` dari Task 2.
- Produces: handler tetap `export default async function handler(req, res)`; tidak ada perubahan bentuk response selain isi teks.

- [ ] **Step 1: Tulis test yang gagal**

Buat `test/sekolah-handler.test.mjs`:

```js
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import handler from "../api/sekolah.js";

const SAMPLE = {
  satuanPendidikan: { nama: "SMP NEGERI 1 BREBES", npsn: "20326575", akreditasi: "A" },
  meta: { lastUpdatedAt: "2026-10-29T17:06:53.819Z" },
};

function createRes() {
  const res = { statusCode: null, body: null, headers: {} };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (payload) => { res.body = payload; return res; };
  return res;
}

let originalFetch;
beforeEach(() => {
  originalFetch = globalThis.fetch;
  process.env.BELAJAR_API_URL = "https://example.test/api/v1";
  globalThis.fetch = async () => ({
    status: 200,
    text: async () => JSON.stringify(SAMPLE),
  });
});
afterEach(() => { globalThis.fetch = originalFetch; });

test("tanpa case: response raw tidak berubah", async () => {
  const res = createRes();
  await handler({ method: "GET", query: { npsn: "20326575" } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, SAMPLE);
});

test("case=title: teks ditransformasi, key terblokir tetap", async () => {
  const res = createRes();
  await handler({ method: "GET", query: { npsn: "20326575", case: "title" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.satuanPendidikan.nama, "SMP Negeri 1 Brebes");
  assert.equal(res.body.satuanPendidikan.npsn, "20326575");
  assert.equal(res.body.satuanPendidikan.akreditasi, "A");
  assert.equal(res.body.meta.lastUpdatedAt, "2026-10-29T17:06:53.819Z");
});

test("case tidak dikenal: 400", async () => {
  const res = createRes();
  await handler({ method: "GET", query: { npsn: "20326575", case: "TITLE" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error, "Nilai 'case' tidak didukung. Gunakan 'title'.");
});

test("case=title berlaku juga untuk keyword", async () => {
  const res = createRes();
  await handler({ method: "GET", query: { keyword: "smp negeri 1 brebes", case: "title" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.satuanPendidikan.nama, "SMP Negeri 1 Brebes");
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node --test test/sekolah-handler.test.mjs`
Expected: FAIL â€” `case=title` belum ditangani (`nama` masih `"SMP NEGERI 1 BREBES"`).

- [ ] **Step 3: Modifikasi `api/sekolah.js`**

Tiga perubahan, sisanya tidak disentuh:

1. Tambah import di baris paling atas:

```js
import { transformCase } from "../lib/title-case.mjs";
```

2. Ganti destructuring query dan tambah validasi tepat setelah pengecekan `req.method`:

```js
  const { path, npsn, keyword, case: caseParam } = req.query;

  if (caseParam !== undefined && caseParam !== "title") {
    return res.status(400).json({ error: "Nilai 'case' tidak didukung. Gunakan 'title'." });
  }
```

3. Ganti baris terakhir `return res.status(response.status).json(data);` menjadi:

```js
    const payload = caseParam === "title" ? transformCase(data) : data;
    return res.status(response.status).json(payload);
```

- [ ] **Step 4: Jalankan seluruh test, pastikan lulus**

Run: `npm test`
Expected: PASS, 17 test, 0 fail.

- [ ] **Step 5: Commit**

```bash
git add api/sekolah.js test/sekolah-handler.test.mjs
git commit -m "feat(api): support opt-in case=title query parameter"
```

---

### Task 4: Fixture response asli + dokumentasi

**Files:**
- Create: `test/fixtures/details-20326575.json`
- Create: `test/fixtures/search-smp-negeri-1-brebes.json`
- Modify: `test/title-case.test.mjs`
- Modify: `README.md`

**Interfaces:**
- Consumes: `transformCase(value)` dari Task 2.
- Produces: tidak ada API baru.

- [ ] **Step 1: Simpan fixture asli**

Ambil langsung dari upstream (read-only GET, bukan bagian test otomatis):

```powershell
$base = "https://api.data.belajar.id/data-portal-backend/v1/master-data/satuan-pendidikan"
$h = @{ "User-Agent" = "Mozilla/5.0"; "Referer" = "https://belajar.id/"; "Accept" = "application/json" }
Invoke-WebRequest "$base/details/20326575" -Headers $h -OutFile "test/fixtures/details-20326575.json"
Invoke-WebRequest "$base/search?keyword=smp%20negeri%201%20brebes" -Headers $h -OutFile "test/fixtures/search-smp-negeri-1-brebes.json"
```

Verifikasi isi tidak kosong: `Get-Item test/fixtures/*.json | Select-Object Name, Length` â€” keduanya > 1000 byte.

- [ ] **Step 2: Tulis test end-to-end yang gagal**

Tambahkan ke `test/title-case.test.mjs`:

```js
import { readFileSync } from "node:fs";

const details = JSON.parse(readFileSync(new URL("./fixtures/details-20326575.json", import.meta.url), "utf8"));
const search = JSON.parse(readFileSync(new URL("./fixtures/search-smp-negeri-1-brebes.json", import.meta.url), "utf8"));

test("response details asli 20326575 ditransformasi benar", () => {
  const sp = transformCase(details).satuanPendidikan;
  assert.equal(sp.nama, "SMP Negeri 1 Brebes");
  assert.equal(sp.bentukPendidikan, "SMP");
  assert.equal(sp.bentukPendidikanGroup, "SMP Sederajat");
  assert.equal(sp.jalurPendidikan, "Formal");
  assert.equal(sp.jenjangPendidikan, "Pendidikan Dasar");
  assert.equal(sp.programPendidikan, "-");
  assert.equal(sp.kementerianPembina, "Kementerian Pendidikan Dasar dan Menengah");
  assert.equal(sp.statusSatuanPendidikan, "Negeri");
  assert.equal(sp.alamatJalan, "Jl. Jend. Sudirman No.175");
  assert.equal(sp.namaDusun, "Brebes");
  assert.equal(sp.sumberListrik, "PLN");
  assert.equal(sp.aksesInternet, "BROADBAND");
  assert.equal(sp.namaKecamatan, "Kec. Brebes");
  assert.equal(sp.namaKabupaten, "Kab. Brebes");
  assert.equal(sp.namaProvinsi, "Prov. Jawa Tengah");
  assert.equal(sp.namaProvinsiDagri, "Jawa Tengah");
  assert.equal(sp.namaNegara, "Indonesia");
  assert.equal(sp.jenisPendidikan, "Pendidikan Umum");

  // tidak boleh berubah
  assert.equal(sp.npsn, "20326575");
  assert.equal(sp.satuanPendidikanId, "00036b5a-2df5-e011-8efc-c9d8e662fb1c");
  assert.equal(sp.kodeWilayah, "032917AI");
  assert.equal(sp.kodeProvinsiDagri, "33");
  assert.equal(sp.akreditasi, "A");
  assert.equal(sp.rt, 6);
  assert.equal(sp.rw, 19);
  assert.equal(sp.lintang, -6.8748);
  assert.equal(sp.email, "smpnegeri1brebes@gmail.com");
  assert.equal(sp.website, "http://www.smpnegeri1brebes.sch.id");
  assert.equal(sp.nomorTelepon, "0283671143");
  assert.equal(sp.tanggalSkPendirian, "1947-06-03T00:00:00Z");
  assert.equal(transformCase(details).meta.lastUpdatedAt, "2026-10-29T17:06:53.819Z");
});

test("response search asli tetap array dan tiap item ditransformasi", () => {
  const out = transformCase(search);
  assert.ok(Array.isArray(out.data));

  const paguyangan = out.data.find((item) => item.npsn === "20338380");
  assert.ok(paguyangan, "npsn 20338380 harus ada di fixture");
  assert.equal(paguyangan.nama, "SMP Negeri 1 Paguyangan");
  assert.equal(paguyangan.alamatJalan, "Jalan Raya Pagojengan No. 1");
  assert.equal(paguyangan.npsn, "20338380");

  // tidak boleh ada nama yang masih HURUF BESAR SEMUA
  for (const item of out.data) {
    assert.notEqual(item.nama, item.nama.toUpperCase(), `masih all-caps: ${item.nama}`);
  }
});
```

- [ ] **Step 3: Jalankan test, pastikan hasil sesuai data asli**

Run: `npm test`
Expected: PASS, 19 test, 0 fail. Kalau ada assert yang meleset, **perbaiki assert-nya sesuai output asli** â€” jangan ubah `lib/title-case.mjs` hanya agar assert lama lulus, kecuali outputnya memang salah menurut spec.

- [ ] **Step 4: Dokumentasikan parameter di `README.md`**

Tambahkan satu subsection setelah blok "Respon JSON" pada bagian *Dynamic API Endpoint*:

````markdown
#### Opsi `case=title`

Secara default response dikembalikan **apa adanya** dari Dapodik, sehingga banyak
field berupa HURUF BESAR SEMUA. Tambahkan `case=title` untuk merapikannya:

```bash
curl -s 'https://api-data-sekolah-indonesia.vercel.app/api/sekolah?npsn=20326575&case=title' | jq
```

```json
{
  "nama": "SMP Negeri 1 Brebes",
  "alamatJalan": "Jl. Jend. Sudirman No.175",
  "namaKabupaten": "Kab. Brebes"
}
```

Aturan:

- Tanpa `case` â†’ response raw (kompatibel dengan versi sebelumnya).
- `case=title` â†’ teks diubah ke Title Case. Field kode/identitas/kontak
  (`npsn`, `kode*`, `*Id`, `email`, `website`, `nomorTelepon`, `akreditasi`,
  `tanggal*`, `lintang`, `bujur`, `rt`, `rw`) **tidak** diubah.
- Nilai `case` lain â†’ `400`.

Singkatan yang dikenali: SD, SMP, SMA, SMK, SLB, MI, MTs, MA, SMAN, SMKN, SMPN,
SDN, TK, PAUD, KB, SDIT, PLN, BROADBAND, dan lainnya (lihat
`lib/title-case.mjs`). Singkatan lokal yang belum terdaftar akan ikut jadi Title
Case; tambahkan ke `ACRONYMS` bila perlu.
````

- [ ] **Step 5: Verifikasi akhir seluruh test**

Run: `npm test`
Expected: PASS, 19 test, 0 fail.

- [ ] **Step 6: Commit**

```bash
git add test/fixtures test/title-case.test.mjs README.md
git commit -m "test: add real upstream fixtures and document case=title"
```

---

## Verifikasi Manual (setelah semua task)

- [ ] `npm test` â†’ semua lulus.
- [ ] Smoke handler lokal tanpa network: `node --test` sudah mencakup ini di Task 3.
- [ ] Cek diff akhir: `git diff main --stat` â€” hanya 6 file yang direncanakan.
- [ ] **Jangan** deploy atau push. Laporkan hasil ke user dan tunggu izin.
