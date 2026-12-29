import { describe, it, expect } from "vitest";
import {
  buildWhatsAppMessage,
  cleanPhoneNumber,
  detectPatientAnomalies,
  DEMO_PATIENTS,
} from "../../src/utils/anomalyDetector";

// Teks resmi yang disetujui Kepala Puskesmas, disalin apa adanya
const APPROVED = `PEMBERITAHUAN HASIL SKRINING KESEHATAN
PUSKESMAS MABU'UN

Salam sehat Bapak/Ibu IBU SITI RAHMA (UJI COBA HIPERTENSI),

Berdasarkan hasil skrining PTM yang telah Anda lakukan di Puskesmas Mabu'un:
• Tekanan Darah: 148/92 mmHg
• Indeks Massa Tubuh (IMT): 24.14

Catatan Petugas Kesehatan:
•  Tekanan darah Anda (148/92 mmHg) tergolong Hipertensi Derajat 1. 
Disarankan evaluasi dan pemeriksaan ulang.

Demi menjaga kesehatan Anda tetap prima dan mencegah risiko komplikasi lebih lanjut, kami menyarankan Bapak/Ibu untuk melakukan pemeriksaan & konsultasi ulang ke Puskesmas Mabu'un.

Jadwal Pendaftaran Puskesmas Mabu'un:
•  Senin – Kamis : 08.00 – 11.00 WITA
•  Jumat : 08.00 – 10.00WITA
•  Sabtu : 08.00 - 10.30 WITA

Pesan ini dikirim otomatis oleh Layanan Skrining Penyakit Tidak Menular Puskesmas Mabu'un`;

const only = (over: Partial<(typeof DEMO_PATIENTS)[number]>) =>
  detectPatientAnomalies([{ ...DEMO_PATIENTS[0], ...over }])[0];

describe("WhatsApp message", () => {
  it("is byte-identical to the approved text for the demo patient", () => {
    expect(only({}).waMessage).toBe(APPROVED);
  });

  it("uses each patient's own values, one bullet per reason", () => {
    const item = only({ Nama: "Budi Dummy", Sistol: "170", Diastol: "105", IMT: "28" });
    expect(item.waMessage).toContain("Bapak/Ibu BUDI DUMMY,");
    expect(item.waMessage).toContain("• Tekanan Darah: 170/105 mmHg\n• Indeks Massa Tubuh (IMT): 28\n");
    expect(item.waMessage).toContain("\n•  Indeks Massa Tubuh (IMT 28) tergolong");
    expect(item.waMessage).not.toContain("SITI");
  });

  it("omits missing lines and the empty name", () => {
    const noImt = only({ Nama: "  ", IMT: "" }).waMessage;
    expect(noImt).toContain("Salam sehat Bapak/Ibu,\n");
    expect(noImt).not.toContain("Indeks Massa Tubuh");
    const noTensi = only({ Sistol: "", Diastol: "", IMT: "29" }).waMessage;
    expect(noTensi).not.toContain("Tekanan Darah");
    expect(buildWhatsAppMessage("", "", "29", ["x"])).toContain("Mabu'un:\n• Indeks");
  });

  it("prints '-' for a missing sistol or diastol, never /0", () => {
    const a = only({ Sistol: "150", Diastol: "" });
    const b = only({ Sistol: "", Diastol: "95" });
    expect(a.tensiStr).toBe("150/-");
    expect(b.tensiStr).toBe("-/95");
    expect(a.waMessage + b.waMessage).not.toMatch(/\/0\b|\b0\/\d/);
  });

  it("returns no number when unusable, without any fallback", () => {
    for (const bad of ["", "-", "0", "08", "080000000001 / 080000000002"]) {
      expect(cleanPhoneNumber(bad)).toBe("");
    }
    expect(cleanPhoneNumber("0800-0000-0001")).toBe("6280000000001");
    expect(only({ Telepon: "" }).waUrl).toBe("");
  });
});
