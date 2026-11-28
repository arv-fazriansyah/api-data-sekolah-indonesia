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

export function toTitleCase(str) {
  if (typeof str !== "string") return str;
  if (!/[A-Z]/.test(str)) return str;
  if (/[a-z]/.test(str)) return str;

  let seenFirstRun = false;
  return str.replace(/[A-Za-z]+/g, (run, offset) => {
    const isFirstRun = !seenFirstRun;
    seenFirstRun = true;

    // Rentetan huruf yang langsung menempel di belakang angka (mis. "032917AI",
    // "NO175") diperlakukan sebagai bagian dari kode/identifier, bukan kata.
    const prevChar = offset > 0 ? str.charAt(offset - 1) : "";
    if (/[0-9]/.test(prevChar)) return run;

    if (ACRONYMS.has(run)) return run;
    if (run.length === 1) return run;

    const lower = run.toLowerCase();
    if (!isFirstRun && LOWERCASE_WORDS.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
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