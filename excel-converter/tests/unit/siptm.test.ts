// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest";
import ExcelJS from "exceljs";
import { readFileSync } from "fs";
import { readExcelFile, exportToTemplate, WrongReportError } from "../../src/utils/excelProcessor";
import { sanitizeForExcel } from "../../src/utils/sanitizer";

const file = (buf: ArrayBuffer | Buffer) => ({ arrayBuffer: async () => buf }) as unknown as File;

async function sheetFile(rows: Record<number, (string | number | null)[]>) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("S");
  for (const [r, values] of Object.entries(rows)) {
    values.forEach((v, c) => (ws.getRow(Number(r)).getCell(c + 1).value = v));
  }
  return file((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}

async function convert(input: File) {
  const template = readFileSync("public/template_kosong.xlsx");
  vi.stubGlobal("fetch", async () => ({ ok: true, arrayBuffer: async () => new Uint8Array(template).buffer }));
  const skipped: string[] = [];
  const blob = await exportToTemplate(await readExcelFile(input), (s) => skipped.push(...s));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await blob.arrayBuffer());
  return { ws: wb.worksheets[0], skipped };
}

afterEach(() => vi.unstubAllGlobals());

describe("sanitizeForExcel", () => {
  it("keeps ' & < > \" through an ExcelJS round trip", async () => {
    const value = `NUR'AINI & <"X"> 😀`;
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("S").getCell("A1").value = sanitizeForExcel(value);
    const back = new ExcelJS.Workbook();
    await back.xlsx.load((await wb.xlsx.writeBuffer()) as ArrayBuffer);
    expect(back.worksheets[0].getCell("A1").value).toBe(value);
  });

  it("removes characters illegal in XML 1.0", () => {
    expect(sanitizeForExcel("a\u0000b\u000Bc\uFFFEd\uD800e\tf😀")).toBe("abcde\tf😀");
  });
});

describe("exportToTemplate column placement", () => {
  it("copies by position for the SIPTM layout", async () => {
    const { ws, skipped } = await convert(file(readFileSync("public/SAMPLE_TEST_PASIEN_ANOMALI.xlsx")));
    expect(skipped).toEqual([]);
    expect(ws.getCell("C6").value).toBe("6309015003750002");
    expect(ws.getCell("D6").value).toContain("Siti Rahma");
    expect(ws.getCell("J6").value).toBe("080000000002");
    expect(ws.getCell("AB6").value).toBe(148);
  });

  it("maps by header name when the column order differs", async () => {
    const { ws, skipped } = await convert(
      await sheetFile({
        1: ["NO", "NIK", "Nama Pasien", "Tanggal Lahir", "Alamat", "No.Telp/HP", "Sistole", "Diastol", "IMT", "RIWAYAT 1", "DIAGNOSIS 1"],
        2: [1, "6309010000000001", "NUR'AINI DUMMY", "01-01-1980", "Jl. Contoh", "080000000001", 150, 95, 24, "x", "HIPERTENSI"],
      })
    );
    const at = (a: string) => ws.getCell(a).value;
    expect([at("C6"), at("D6"), at("E6"), at("I6"), at("J6"), at("AB6"), at("AC6"), at("AI6")]).toEqual([
      "6309010000000001", "NUR'AINI DUMMY", "01-01-1980", "Jl. Contoh", "080000000001", 150, 95, "HIPERTENSI",
    ]);
    expect(at("B6")).toBeNull();
    expect(at("O6")).toBeNull();
    expect(at("R6")).toBeNull();
    expect(skipped).toEqual(["NO", "IMT", "RIWAYAT 1"]);
  });
});

describe("ePuskesmas reports", () => {
  it.each([
    ["Laporan Harian", 26, ["No", "Nama Pasien", "NIK", "Sistole", "Diastole", "ICD-X 1", "Diagnosa 1"]],
    ["Laporan Pemeriksaan Laboratorium", 9, ["No", "Nama Pasien", "ID KTP/Paspor", "Pemeriksaan", "Hasil"]],
  ])("names %s", async (name, row, headers) => {
    const err = await readExcelFile(await sheetFile({ [row]: headers, [row + 1]: [1, "BUDI DUMMY"] })).catch((e) => e);
    expect(err).toBeInstanceOf(WrongReportError);
    expect(err.message).toContain(name);
    expect(err.message).toContain("bukan file SIPTM");
  });

  it("keeps the old message for other files", async () => {
    await expect(readExcelFile(await sheetFile({ 1: ["a", "b"] }))).rejects.toThrow('Kolom "NIK" tidak ditemukan');
  });
});
