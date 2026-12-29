// Membuat public/SAMPLE_TEST_PASIEN_ANOMALI.xlsx (data karangan) dengan kolom template SIPTM.
import ExcelJS from "exceljs";
import path from "path";
import { fileURLToPath } from "url";

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");

// NIK, nama, tgl lahir, jenis kelamin, RT, sistol, diastol, tinggi, berat, diagnosis
const patients = [
  ["6309011508800001", "Bpk. Malka (Uji Coba Tensi Tinggi)", "15-08-1980", "LAKI-LAKI", "05", 165, 100, 168, 80, "HIPERTENSI"],
  ["6309015003750002", "Ibu Siti Rahma (Uji Coba Hipertensi)", "10-03-1975", "PEREMPUAN", "02", 148, 92, 155, 58, "HIPERTENSI"],
  ["6309012211900003", "Ahmad Fauzi (Uji Coba Obesitas)", "22-11-1990", "LAKI-LAKI", "08", 125, 82, 170, 86, "OBESITAS"],
  ["6309014506950004", "Dewi Lestari (Hasil Sehat Normal)", "05-06-1995", "PEREMPUAN", "01", 118, 78, 160, 55, null],
  ["6309011212850005", "Hj. Mardiah (Hipertensi Berat)", "12-12-1985", "PEREMPUAN", "03", 170, 105, 152, 65, "HIPERTENSI"],
];

const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile(path.join(publicDir, "template_kosong.xlsx"));
const ws = workbook.worksheets[0];

patients.forEach(([nik, nama, lahir, jk, rt, sistol, diastol, tinggi, berat, diagnosis], i) => {
  const cells = {
    B: "01-12-2026", C: nik, D: nama, E: lahir, F: jk, I: `Kelurahan Mabuun RT ${rt}`,
    J: `08000000000${i + 1}`, AB: sistol, AC: diastol, AD: tinggi, AE: berat, AI: diagnosis,
  };
  for (const [col, value] of Object.entries(cells)) ws.getCell(`${col}${6 + i}`).value = value;
});

await workbook.xlsx.writeFile(path.join(publicDir, "SAMPLE_TEST_PASIEN_ANOMALI.xlsx"));
