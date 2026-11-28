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
