import ExcelJS from "exceljs";
import JSZip from "jszip";
import { PatientData, ValidationResult, ColumnValidation, RowValidation, ProcessResult, SheetHeader } from "../types";
import { validateNIK, validateTanggalLahir, validateIMT, calculateIMT, isEmptyValue } from "./validators";
import { sanitizeForExcel } from "./sanitizer";
import { sortPatientsByBirthDate } from "./sortPatients";

type RawValue = string | number | boolean | null;

function cellToString(val: ExcelJS.CellValue): string {
  if (val == null) return "";
  if (val instanceof Date) {
    const d = val as Date;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  if (typeof val === "object" && "text" in (val as object)) {
    return String((val as { text: string }).text);
  }
  return String(val);
}

function cellToRaw(val: ExcelJS.CellValue): RawValue {
  if (val == null) return null;
  if (val instanceof Date) return cellToString(val);
  if (typeof val === "object" && "text" in (val as object)) {
    return String((val as { text: string }).text);
  }
  return val as RawValue;
}

function normalizeHeader(val: ExcelJS.CellValue): string {
  return cellToString(val).trim().toUpperCase();
}

function findColByKeyword(headers: string[], ...keywords: string[]): number {
  for (const kw of keywords) {
    const idx = headers.findIndex((h) => h === kw);
    if (idx >= 0) return idx;
  }
  for (const kw of keywords) {
    const idx = headers.findIndex((h) => h.includes(kw));
    if (idx >= 0) return idx;
  }
  return -1;
}

interface ColMap {
  nik: number;
  nama: number;
  tanggalLahir: number;
  alamat: number;
  telepon: number;
  tinggiBadan: number;
  beratBadan: number;
  imtDirect: number;
  sistol: number;
  diastol: number;
  totalCols: number;
}

function buildColMap(headerRow: string[]): ColMap {
  return {
    nik: findColByKeyword(headerRow, "NIK"),
    nama: findColByKeyword(headerRow, "NAMA PASIEN*", "NAMA PASIEN", "NAMA"),
    tanggalLahir: findColByKeyword(headerRow, "TANGGAL LAHIR *", "TANGGAL LAHIR*", "TANGGAL LAHIR", "TGL LAHIR"),
    alamat: findColByKeyword(headerRow, "ALAMAT*", "ALAMAT LENGKAP", "ALAMAT"),
    telepon: findColByKeyword(headerRow, "NO.TELP/HP", "TELEPON", "NO TELEPON", "TELP", "HP", "NO HP"),
    tinggiBadan: findColByKeyword(headerRow, "TINGGI BADAN(CM)", "TINGGI BADAN", "TINGGI"),
    beratBadan: findColByKeyword(headerRow, "BERAT BADAN (KG)", "BERAT BADAN", "BERAT"),
    imtDirect: findColByKeyword(headerRow, "IMT"),
    sistol: findColByKeyword(headerRow, "SISTOL", "SISTOLE", "TD SISTOL"),
    diastol: findColByKeyword(headerRow, "DIASTOL", "DIASTOLE", "TD DIASTOL"),
    totalCols: headerRow.length,
  };
}

function isHeaderText(val: ExcelJS.CellValue): boolean {
  if (val == null) return false;
  const s = cellToString(val).trim().toUpperCase();
  return s === "NIK" || s === "NAMA PASIEN*" || s === "NAMA" || s === "TANGGAL PEMERIKSAAN*";
}

function readHeader(worksheet: ExcelJS.Worksheet, nikRow: number, nikCol: number): SheetHeader {
  // Satu baris grup di atas "NIK", baris NIK, lalu sub-judul (NIK-nya sel gabungan)
  const rows = nikRow > 1 ? [nikRow - 1, nikRow] : [nikRow];
  for (let r = nikRow + 1; isHeaderText(worksheet.getRow(r).getCell(nikCol).value); r++) rows.push(r);

  // Scan only actual used columns — avoid iterating up to Excel's max (16384)
  let lastCol = 0;
  for (const r of rows) {
    worksheet.getRow(r).eachCell({ includeEmpty: false }, (_, c) => {
      if (c > lastCol) lastCol = c;
    });
  }
  const maxCols = Math.max(lastCol, 120);

  const header: SheetHeader = { row: [], paths: [] };
  for (let c = 1; c <= maxCols; c++) {
    header.row.push(normalizeHeader(worksheet.getRow(nikRow).getCell(c).value));
    const path: string[] = [];
    for (const r of rows) {
      const text = cellToString(worksheet.getRow(r).getCell(c).value).replace(/\s+/g, " ").trim();
      if (text && text !== path[path.length - 1]) path.push(text);
    }
    header.paths.push(path);
  }
  return header;
}

const KEY_COLS = ["nik", "nama", "tanggalLahir", "alamat", "sistol", "diastol"] as const;

// Nama lain yang juga diterima saat membaca file
const HEADER_ALIASES: Record<string, string> = {
  NAMA: "NAMAPASIEN",
  TGLLAHIR: "TANGGALLAHIR",
  TELEPON: "NOTELPHP",
  NOTELEPON: "NOTELPHP",
  TELP: "NOTELPHP",
  HP: "NOTELPHP",
  NOHP: "NOTELPHP",
  ALAMATLENGKAP: "ALAMAT",
  SISTOLE: "SISTOL",
  TDSISTOL: "SISTOL",
  DIASTOLE: "DIASTOL",
  TDDIASTOL: "DIASTOL",
  TINGGIBADAN: "TINGGIBADANCM",
  BERATBADAN: "BERATBADANKG",
};

const headerKey = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");
const leafKey = (path: string[]): string => headerKey(path[path.length - 1] ?? "");
const pathKey = (path: string[]): string => path.map(headerKey).join("|");

/** Indeks kolom template untuk tiap kolom input (-1 = tidak ada atau meragukan). */
function matchColumns(input: string[][], template: string[][]): number[] {
  const only = (test: (p: string[]) => boolean): number => {
    const hits = template.flatMap((p, i) => (p.length && test(p) ? [i] : []));
    return hits.length === 1 ? hits[0] : -1;
  };

  const found = input.map((path) => {
    if (!path.length) return { target: -1, exact: false };
    const leaf = leafKey(path);
    let target = only((p) => leafKey(p) === leaf);
    if (target < 0) target = only((p) => pathKey(p) === pathKey(path));
    if (target >= 0) return { target, exact: true };
    const alias = HEADER_ALIASES[leaf];
    return { target: alias ? only((p) => leafKey(p) === alias) : -1, exact: false };
  });

  // Dua kolom input ke satu kolom template: judul persis menang, kalau seri jangan ditebak
  return found.map(({ target, exact }, i) => {
    const rival = found.some((f, j) => j !== i && f.target === target && (f.exact || !exact));
    return target >= 0 && !rival ? target : -1;
  });
}

export class WrongReportError extends Error {}

const DAILY_TRACKER_REPORTS = [
  { name: "Laporan Harian", headers: [["NAMA PASIEN"], ["SISTOLE"], ["DIASTOLE"], ["ICD-X 1", "DIAGNOSA 1"]] },
  { name: "Laporan Pemeriksaan Laboratorium", headers: [["NAMA PASIEN"], ["ID KTP/PASPOR"], ["PEMERIKSAAN"], ["HASIL"]] },
];

/** Laporan ePuskesmas yang sering salah diupload ke sini. */
function rejectOtherReports(worksheet: ExcelJS.Worksheet): void {
  for (let r = 1; r <= Math.min(worksheet.rowCount, 40); r++) {
    const cells = new Set<string>();
    worksheet.getRow(r).eachCell({ includeEmpty: false }, (cell) => {
      cells.add(normalizeHeader(cell.value));
    });
    const report = DAILY_TRACKER_REPORTS.find((rep) => rep.headers.every((alt) => alt.some((h) => cells.has(h))));
    if (report) {
      throw new WrongReportError(`Ini ${report.name} dari ePuskesmas, bukan file SIPTM. Upload di Daily Tracker.`);
    }
  }
}

export async function readExcelFile(file: File): Promise<PatientData[]> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error("File Excel tidak memiliki worksheet.");
  rejectOtherReports(worksheet);

  let headerRowNum = -1;
  let nikColIdx = -1;
  const maxScan = Math.min(worksheet.rowCount, 15);

  for (let r = 1; r <= maxScan; r++) {
    const row = worksheet.getRow(r);
    let found = false;
    row.eachCell({ includeEmpty: false }, (cell, colNum) => {
      if (found) return;
      const val = normalizeHeader(cell.value);
      if (val === "NIK") {
        headerRowNum = r;
        nikColIdx = colNum;
        found = true;
      }
    });
    if (found) break;
  }

  if (headerRowNum < 0 || nikColIdx < 0) {
    throw new Error('Kolom "NIK" tidak ditemukan. Pastikan file sudah benar.');
  }

  const header = readHeader(worksheet, headerRowNum, nikColIdx);
  const maxCols = header.row.length;
  const cols = buildColMap(header.row);

  let firstDataRow = -1;
  for (let r = headerRowNum + 1; r <= Math.min(worksheet.rowCount, headerRowNum + 10); r++) {
    const nikCell = worksheet.getRow(r).getCell(nikColIdx).value;
    if (nikCell != null && !isHeaderText(nikCell)) {
      firstDataRow = r;
      break;
    }
  }

  if (firstDataRow < 0) {
    throw new Error("Tidak ada data pasien ditemukan (file hanya memiliki header).");
  }

  const patients: PatientData[] = [];

  for (let r = firstDataRow; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);

    const nikVal = row.getCell(nikColIdx).value;
    if (nikVal == null || isHeaderText(nikVal)) continue;

    const rawValues: RawValue[] = [];
    for (let c = 1; c <= maxCols; c++) {
      rawValues.push(cellToRaw(row.getCell(c).value));
    }

    const getStr = (idx: number): string => {
      if (idx < 0 || idx >= rawValues.length) return "";
      const v = rawValues[idx];
      if (v == null) return "";
      return String(v).trim();
    };

    const nikRaw = getStr(nikColIdx - 1);
    const nik = nikRaw.replace(/\.0$/, "");

    let imtStr = "";
    if (cols.imtDirect >= 0) {
      imtStr = getStr(cols.imtDirect);
    }
    if (!imtStr && cols.tinggiBadan >= 0 && cols.beratBadan >= 0) {
      const tinggi = parseFloat(getStr(cols.tinggiBadan).replace(",", "."));
      const berat = parseFloat(getStr(cols.beratBadan).replace(",", "."));
      imtStr = calculateIMT(isNaN(tinggi) ? null : tinggi, isNaN(berat) ? null : berat);
    }

    patients.push({
      NIK: nik,
      Nama: cols.nama >= 0 ? getStr(cols.nama) : "",
      TanggalLahir: cols.tanggalLahir >= 0 ? getStr(cols.tanggalLahir) : "",
      IMT: imtStr,
      Alamat: cols.alamat >= 0 ? getStr(cols.alamat) : "",
      Telepon: cols.telepon >= 0 ? getStr(cols.telepon) : "",
      Sistol: cols.sistol >= 0 ? getStr(cols.sistol) : "",
      Diastol: cols.diastol >= 0 ? getStr(cols.diastol) : "",
      rawValues,
      header,
    });
  }

  if (patients.length === 0) {
    throw new Error("Tidak ada data pasien ditemukan (file hanya memiliki header).");
  }

  // Urutkan tua → muda di sini, sekali saja, supaya validasi, pratinjau,
  // dan file hasil convert semuanya memakai urutan yang sama.
  return sortPatientsByBirthDate(patients);
}

export function validatePatients(patients: PatientData[]): ValidationResult {
  const columnDefs: Array<{
    key: keyof PatientData;
    label: string;
    validate?: (v: string) => boolean;
    errorMessage?: string;
  }> = [
    { key: "NIK", label: "NIK", validate: validateNIK, errorMessage: "Format NIK salah (harus 16 digit angka)" },
    { key: "Nama", label: "Nama Pasien" },
    { key: "TanggalLahir", label: "Tanggal Lahir", validate: validateTanggalLahir, errorMessage: "Format tanggal salah" },
    { key: "IMT", label: "IMT", validate: validateIMT, errorMessage: "IMT tidak valid (harus angka > 0)" },
    { key: "Alamat", label: "Alamat" },
    { key: "Telepon", label: "No. Telepon" },
  ];

  const columnMap: Record<string, ColumnValidation> = {};
  for (const col of columnDefs) {
    columnMap[col.key] = { column: col.label, emptyCount: 0, invalidCount: 0, status: "valid" };
  }

  const rowValidations: RowValidation[] = [];
  let validRows = 0;

  for (let i = 0; i < patients.length; i++) {
    const patient = patients[i];
    const errors: Record<string, string> = {};

    for (const col of columnDefs) {
      const value = patient[col.key] as string;
      if (isEmptyValue(value)) {
        columnMap[col.key].emptyCount++;
        errors[col.key] = "Data kosong";
      } else if (col.validate && !col.validate(value)) {
        columnMap[col.key].invalidCount++;
        errors[col.key] = col.errorMessage ?? "Format salah";
      }
    }

    if (Object.keys(errors).length > 0) {
      rowValidations.push({ rowIndex: i + 1, data: patient, errors });
    } else {
      validRows++;
    }
  }

  for (const col of columnDefs) {
    const cv = columnMap[col.key];
    if (cv.invalidCount > 0) cv.status = "invalid";
    else if (cv.emptyCount > 0) cv.status = "empty";
    else cv.status = "valid";
  }

  const totalEmpty = Object.values(columnMap).reduce((s, c) => s + c.emptyCount, 0);
  const totalInvalid = Object.values(columnMap).reduce((s, c) => s + c.invalidCount, 0);

  return {
    columnValidations: columnDefs.map((c) => columnMap[c.key]),
    rowValidations,
    totalRows: patients.length,
    validRows,
    problematicRows: patients.length - validRows,
    totalEmpty,
    totalInvalid,
  };
}

export async function processFile(file: File): Promise<ProcessResult> {
  const patients = await readExcelFile(file);
  const validation = validatePatients(patients);
  return { patients, validation };
}

export async function injectExtLst(templateBuffer: ArrayBuffer, outputBuffer: ArrayBuffer): Promise<ArrayBuffer> {
  try {
    const templateZip = await JSZip.loadAsync(templateBuffer);
    const outputZip = await JSZip.loadAsync(outputBuffer);

    const sheetFiles = ["xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"];
    for (const sheetFile of sheetFiles) {
      const templateEntry = templateZip.file(sheetFile);
      const outputEntry = outputZip.file(sheetFile);
      if (!templateEntry || !outputEntry) continue;

      const templateXml = await templateEntry.async("string");
      let outputXml = await outputEntry.async("string");

      // 1. Copy worksheet tag untuk mengimpor semua XML namespaces (seperti xmlns:x14)
      // Ini WAJIB dilakukan agar tidak terjadi "XML parsing error" karena namespace x14 tidak dikenali.
      const worksheetTagMatch = templateXml.match(/<worksheet[^>]*>/);
      if (worksheetTagMatch) {
        outputXml = outputXml.replace(/<worksheet[^>]*>/, worksheetTagMatch[0]);
      }

      // 2. Ambil dan inject extLst (yang berisi data validation / dropdown modern)
      const extLstMatch = templateXml.match(/<extLst>[\s\S]*<\/extLst>/);
      if (extLstMatch) {
        // Perpanjang range sqref (contoh A2:A10 menjadi A2:A10000) agar dropdown turun ke bawah
        let extLst = extLstMatch[0].replace(/:([A-Z]+)\d+/g, ':$110000');

        if (outputXml.includes("<extLst>")) {
          outputXml = outputXml.replace(/<extLst>[\s\S]*<\/extLst>/, extLst);
        } else {
          outputXml = outputXml.replace("</worksheet>", extLst + "</worksheet>");
        }
      }

      outputZip.file(sheetFile, outputXml);
    }

    return outputZip.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
  } catch {
    return outputBuffer;
  }
}

export async function exportToTemplate(
  patients: PatientData[],
  onSkipped?: (columns: string[]) => void
): Promise<Blob> {
  let workbook: ExcelJS.Workbook;
  let templateBuffer: ArrayBuffer | null = null;

  try {
    const response = await fetch("/template_kosong.xlsx");
    if (!response.ok) throw new Error("Template tidak ditemukan");
    templateBuffer = await response.arrayBuffer();
    workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(templateBuffer);
  } catch {
    workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet("Data Pasien");
    ws.getRow(1).getCell(1).value = "Template gagal dimuat";
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error("Template tidak memiliki worksheet.");

  let templateHeaderRow = -1;
  let templateNikCol = -1;
  const maxScan = Math.min(worksheet.rowCount, 15);
  for (let r = 1; r <= maxScan; r++) {
    const row = worksheet.getRow(r);
    let found = false;
    row.eachCell({ includeEmpty: false }, (cell, colNum) => {
      if (found) return;
      if (normalizeHeader(cell.value) === "NIK") {
        templateHeaderRow = r;
        templateNikCol = colNum;
        found = true;
      }
    });
    if (found) break;
  }

  let startRow = templateHeaderRow >= 0 ? templateHeaderRow + 1 : 6;
  const nikCol = templateNikCol > 0 ? templateNikCol : 3;
  const scanEnd = startRow + 20;
  for (let r = startRow; r <= scanEnd; r++) {
    const nikCell = worksheet.getRow(r).getCell(nikCol).value;
    if (nikCell != null && isHeaderText(nikCell)) {
      startRow = r + 1;
    } else {
      startRow = r;
      break;
    }
  }

  // Susunan kolom sama dengan template: salin per posisi. Beda: cocokkan per nama judul.
  const header = patients[0]?.header;
  let targets: number[] | null = null;
  let templateCols = 0;
  if (header && templateHeaderRow >= 0) {
    const template = readHeader(worksheet, templateHeaderRow, templateNikCol);
    const inputMap = buildColMap(header.row);
    const templateMap = buildColMap(template.row);
    if (KEY_COLS.some((k) => inputMap[k] !== templateMap[k])) {
      targets = matchColumns(header.paths, template.paths);
      templateCols = template.paths.length;
      const skipped = header.paths.flatMap((path, c) => {
        if (targets![c] >= 0) return [];
        if (path.length) return [path[path.length - 1]];
        const hasData = patients.some((p) => p.rawValues[c] != null);
        return hasData ? [`Kolom ${worksheet.getColumn(c + 1).letter} (tanpa judul)`] : [];
      });
      onSkipped?.([...new Set(skipped)]);
    }
  }

  for (let i = 0; i < patients.length; i++) {
    const patient = patients[i];
    const rowNum = startRow + i;
    const row = worksheet.getRow(rowNum);

    let values = patient.rawValues;
    if (targets) {
      values = new Array<RawValue>(templateCols).fill(null);
      for (let c = 0; c < targets.length; c++) {
        if (targets[c] >= 0) values[targets[c]] = patient.rawValues[c];
      }
    }

    for (let c = 1; c <= values.length; c++) {
      const raw = values[c - 1];
      const cell = row.getCell(c);
      
      if (raw != null) {
        // Terapkan fungsi sanitasi jika nilai adalah string
        if (typeof raw === "string") {
          cell.value = sanitizeForExcel(raw);
        } else {
          cell.value = raw as ExcelJS.CellValue;
        }
      } else {
        // Hapus nilai bawaan template (seperti "Tidak") jika input aslinya memang kosong
        cell.value = null;
      }
    }

    row.commit();
  }

  const excelBuffer = await workbook.xlsx.writeBuffer();

  let finalBuffer: ArrayBuffer;
  if (templateBuffer) {
    finalBuffer = await injectExtLst(templateBuffer, excelBuffer as ArrayBuffer);
  } else {
    finalBuffer = excelBuffer as ArrayBuffer;
  }

  return new Blob([finalBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
