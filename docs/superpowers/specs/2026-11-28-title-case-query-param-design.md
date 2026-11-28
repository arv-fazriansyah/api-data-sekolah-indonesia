# Design — `?case=title` untuk `/api/sekolah`

Tanggal: 2026-11-28
Status: menunggu approval
Revisi 2 — disesuaikan setelah sampling data upstream asli.

## Kenapa

Response `/api/sekolah` mengembalikan teks HURUF BESAR SEMUA (`"SMP NEGERI 1 BREBES"`,
`"KAB. BREBES"`, `"PENDIDIKAN DASAR"`). Penyebabnya bukan kode kita: `api/sekolah.js`
hanya proxy yang meneruskan JSON dari `BELAJAR_API_URL` apa adanya, dan Dapodik
menyimpan datanya uppercase.

Konsumen yang menampilkan data ini ke manusia harus men-transform sendiri. Kita
sediakan transformasinya di API, tapi **opt-in**, supaya konsumen lama yang
membandingkan string mentah tidak patah.

## Upstream (hasil verifikasi)

```
BELAJAR_API_URL=https://api.data.belajar.id/data-portal-backend/v1/master-data/satuan-pendidikan
```

- `GET {base}/details/{npsn}` → `{ satuanPendidikan: {...}, meta: {...} }`
- `GET {base}/search?keyword=...` → `{ data: [ {...}, {...} ] }`
- Bisa diakses tanpa auth, cukup header `User-Agent`/`Referer`/`Accept` yang sudah ada.

Dua bentuk response berbeda (objek vs array) → transformasi wajib rekursif.

## Kontrak API

```
GET /api/sekolah?npsn=20326575&case=title
GET /api/sekolah?keyword=smp+negeri+1+brebes&case=title
GET /api/sekolah?path=details/20326575&case=title
```

| `case` | Perilaku |
|---|---|
| tidak dikirim | **raw**, identik dengan response hari ini |
| `title` | transformasi diterapkan |
| nilai lain | `400 { "error": "Nilai 'case' tidak didukung. Gunakan 'title'." }` |

Berlaku sama untuk `npsn`, `keyword`, dan `path`.

Contoh hasil (semua dari data asli, bukan karangan):

```
nama              : "SMP NEGERI 1 BREBES"                     -> "SMP Negeri 1 Brebes"
namaKabupaten     : "KAB. BREBES"                             -> "Kab. Brebes"
namaProvinsi      : "PROV. JAWA TENGAH"                       -> "Prov. Jawa Tengah"
namaKecamatan     : "KEC. BREBES"                             -> "Kec. Brebes"
alamatJalan       : "JL. JEND. SUDIRMAN NO.175"               -> "Jl. Jend. Sudirman No.175"
jenjangPendidikan : "PENDIDIKAN DASAR"                        -> "Pendidikan Dasar"
kementerianPembina: "KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH" -> "Kementerian Pendidikan Dasar dan Menengah"
nama              : "DESA AORNAKAN II"                        -> "Desa Aornakan II"
nama              : "MA AR-RIDHO"                             -> "MA Ar-Ridho"
nama              : "SLB (KHUSUS AUTIS) AGCA CENTER MANADO"   -> "SLB (Khusus Autis) Agca Center Manado"
alamatJalan       : "JL. TELAGA INTAN RT.31 RW.03 NO.01 KEL.TELAGA BIRU KEC.BANJARMASIN BARA"
                                                              -> "Jl. Telaga Intan RT.31 RW.03 No.01 Kel.Telaga Biru Kec.Banjarmasin Bara"
sumberListrik     : "PLN"                                     -> "PLN"
npsn              : "20326575"                                -> tidak berubah
email             : "smpnegeri1brebes@gmail.com"              -> tidak berubah
```

## Aturan transformasi

Fungsi murni, jalan rekursif atas JSON hasil parse (objek, array, nested).

### 1. Blokir per key

Key berikut tidak pernah disentuh, apa pun isinya:
`npsn`, `satuanPendidikanId`, `yayasanId`, `npyp`, `kode*`, `*Id`,
`email`, `website`, `nomorTelepon`, `nomorFax`, `akreditasi`,
`tanggal*`, `lintang`, `bujur`, `rt`, `rw`, `lastUpdatedAt`.

### 2. Guard all-caps per string

String hanya diproses kalau **tidak punya huruf kecil** dan **punya minimal satu
huruf besar**. Ini otomatis melewati email, URL, UUID, tanggal ISO, angka, dan `"-"`.

### 3. Proses per rentetan huruf, bukan per kata

Cari setiap rentetan `[A-Za-z]+` di dalam string (regex replace). Karakter lain —
spasi, titik, koma, hyphen, kurung, garis miring, angka — dibiarkan apa adanya.
Ini yang mencegah `KEL.TELAGA` jadi `Kel.telaga` dan `(KHUSUS` jadi `(khusus`.

Tiap rentetan diputuskan:

- **dibiarkan uppercase** kalau: ada di kamus singkatan, atau panjangnya 1 huruf,
  atau angka Romawi
- **di-lowercase** kalau: ada di daftar kata sambung **dan** bukan kata pertama
  di string
- **selain itu**: lowercase lalu uppercase huruf pertama

### 4. Kamus

- **Singkatan pendidikan**: `SD SMP SMA SMK SLB MI MTS MTSN MIN MAN MA MAK SMAN
  SMKN SMPN SDN SLBN TK PAUD KB TPA RA SDIT SMPIT SMAIT SKB PKBM`
- **Wilayah/alamat**: `RT RW`
- **Teknis**: `PLN GENSET BROADBAND ADSL VSAT FIBER`
- **Institusi**: `UPTD UPT BKK PKK`
- **Angka Romawi**: `II III IV VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX`
  (`I` sudah tertangkap aturan 1 huruf)
- **Kata sambung** (lowercase): `dan atau di ke dari pada untuk dengan dalam yang serta oleh`

Sengaja **tidak** dimasukkan: `KAB`, `PROV`, `KEC`, `KEL`, `JL`, `JLN`, `KP`, `NO`,
`KM` — semuanya jadi `Kab.`, `Prov.`, `Kec.`, `Kel.`, `Jl.`, `Jln.`, `Kp.`, `No.`,
`Km.` sesuai gaya penulisan Indonesia.

## File yang berubah

| File | Isi |
|---|---|
| `lib/title-case.mjs` (baru) | `toTitleCase(str)`, `transformCase(value)`, `NEVER_TOUCH_KEYS`, `ACRONYMS`, `LOWERCASE_WORDS` |
| `api/sekolah.js` | baca `case`, validasi, `transformCase(data)` sebelum `res.json` |
| `test/title-case.test.mjs` (baru) | unit test `node:test` |
| `test/fixtures/*.json` (baru) | response asli dari upstream (details + search) |
| `package.json` | tambah `"scripts": { "test": "node --test" }` saja |
| `README.md` | dokumentasi parameter `case` |

Helper di `lib/` (bukan `api/`) supaya tidak ikut jadi route Vercel. Ekstensi
`.mjs` supaya tidak perlu mengubah `"type"` di `package.json` — nol perubahan pada
cara modul yang sudah ada di-resolve.

## Verifikasi

- `npm test` — fixture asli di atas, assert output persis; plus kasus: string kosong,
  `"-"`, email/URL/UUID tidak berubah, key terblokir, nested object & array.
- Smoke handler lokal: `api/sekolah.js` dipanggil dengan `fetch` di-stub, cek
  `case` kosong → output identik raw; `case=title` → berubah; `case=foo` → 400.
- Smoke sekali ke upstream asli (GET read-only, manual, bukan bagian test otomatis)
  untuk memastikan `BELAJAR_API_URL` di atas memang benar.
- Tidak deploy, tidak push tanpa izin.

## Non-goals

- Tidak mengubah default response.
- Tidak menyentuh data upstream.
- Tidak ada normalisasi Unicode/fuzzy, tidak rename field, tidak menambah dependency.

## Risiko

- Kamus singkatan best-effort: singkatan lokal yang belum terdaftar jadi Title Case
  (contoh `"BKK"` → `"Bkk"`, `"SIT"` → `"Sit"`). Mitigasi: kamus satu baris gampang
  ditambah, perilaku dikunci test, dan `case=title` opt-in jadi raw tetap tersedia.
- Vercel harus bisa bundle import `../lib/title-case.mjs`. Kalau gagal, fallback:
  pindahkan helper inline ke `api/sekolah.js` (kode sama, cuma lokasi).
