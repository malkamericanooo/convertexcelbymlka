export function sanitizeForExcel(value: string): string {
  if (!value || typeof value !== "string") return value;

  // Hanya buang karakter yang dilarang XML 1.0. Escape & < > " ' sudah dikerjakan ExcelJS.
  return value.replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "");
}
