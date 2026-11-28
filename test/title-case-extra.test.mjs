import { test } from "node:test";
import assert from "node:assert/strict";
import { toTitleCase, transformCase } from "../lib/title-case.mjs";

test("HIN (singkatan belum ada di kamus) jadi Hin", () => {
  assert.equal(toTitleCase("YAYASAN HIN AL HIKMAH"), "Yayasan Hin Al Hikmah");
});

test("string yang sudah punya huruf kecil tidak berubah", () => {
  assert.equal(toTitleCase("Smp Negeri 1"), "Smp Negeri 1");
  assert.equal(toTitleCase("SMP Negeri 1"), "SMP Negeri 1");
});

test("top-level non-string lewat tanpa error", () => {
  assert.equal(transformCase(6), 6);
  assert.equal(transformCase(null), null);
  assert.equal(transformCase(true), true);
  assert.equal(transformCase("HALO"), "Halo");
  assert.equal(transformCase(""), "");
});

test("angka romawi lengkap tetap uppercase", () => {
  for (const r of ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"]) {
    assert.equal(toTitleCase(`DUSUN ${r}`), `Dusun ${r}`, r);
  }
});

test("rentetan huruf setelah angka dibiarkan (ruling Task 1)", () => {
  assert.equal(toTitleCase("RUANGAN 101ABC"), "Ruangan 101ABC");
  assert.equal(toTitleCase("032917AI"), "032917AI");
});

test("transformCase tidak boleh pollute prototype", () => {
  const out = transformCase(JSON.parse('{"__proto__":{"polluted":true},"constructor":{"x":1},"nama":"HALO"}'));
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(out.polluted, undefined);
  assert.equal(out.nama, "Halo");
  // key __proto__ dibuat sebagai own property, bukan setter
  assert.ok(Object.prototype.hasOwnProperty.call(out, "__proto__"));
});
