import { test } from "node:test";
import assert from "node:assert/strict";
import { toTitleCase, transformCase, isProtectedKey } from "../lib/title-case.mjs";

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