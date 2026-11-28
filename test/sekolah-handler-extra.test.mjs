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

test("case kosong: 400", async () => {
  const res = createRes();
  await handler({ method: "GET", query: { npsn: "20326575", case: "" } }, res);
  assert.equal(res.statusCode, 400);
});

test("case=title lewat route path", async () => {
  const res = createRes();
  await handler({ method: "GET", query: { path: "details/20326575", case: "title" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.satuanPendidikan.nama, "SMP Negeri 1 Brebes");
});

test("response non-2xx tidak ditransformasi meskipun case=title", async () => {
  globalThis.fetch = async () => ({
    status: 404,
    text: async () => JSON.stringify({ error: "NOT FOUND" }),
  });
  const res = createRes();
  await handler({ method: "GET", query: { npsn: "20326575", case: "title" } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error, "NOT FOUND");
});
