import { PatientData, PatientAnomaly, AnomalySeverity } from "../types";

/**
 * Standardize Indonesian phone number to international 62 format (without + or dashes)
 * e.g. 080000000001 -> 6280000000001. Returns "" when the number cannot be used.
 */
export function cleanPhoneNumber(phone: string): string {
  if (!phone) return "";
  let digits = phone.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }
  // Terlalu pendek, atau dua nomor dalam satu sel: jangan ditebak
  return /^\d{10,15}$/.test(digits) ? digits : "";
}

/**
 * Pesan pengingat resmi Puskesmas Mabu'un (Revisi Kepala Puskesmas).
 * Teksnya disetujui Kepala Puskesmas: jangan ubah kata, spasi, atau baris.
 */
export function buildWhatsAppMessage(
  nama: string,
  tensiStr: string,
  imtStr: string,
  reasons: string[]
): string {
  const sapaan = nama.trim() ? `Bapak/Ibu ${nama.trim().toUpperCase()}` : "Bapak/Ibu";
  const hasil = [
    tensiStr && `• Tekanan Darah: ${tensiStr} mmHg`,
    imtStr && `• Indeks Massa Tubuh (IMT): ${imtStr}`,
  ]
    .filter(Boolean)
    .join("\n");
  const catatan = reasons.map((r) => `•  ${r}`).join("\n");

  return `PEMBERITAHUAN HASIL SKRINING KESEHATAN
PUSKESMAS MABU'UN

Salam sehat ${sapaan},

Berdasarkan hasil skrining PTM yang telah Anda lakukan di Puskesmas Mabu'un:
${hasil}

Catatan Petugas Kesehatan:
${catatan}

Demi menjaga kesehatan Anda tetap prima dan mencegah risiko komplikasi lebih lanjut, kami menyarankan Bapak/Ibu untuk melakukan pemeriksaan & konsultasi ulang ke Puskesmas Mabu'un.

Jadwal Pendaftaran Puskesmas Mabu'un:
•  Senin – Kamis : 08.00 – 11.00 WITA
•  Jumat : 08.00 – 10.00WITA
•  Sabtu : 08.00 - 10.30 WITA

Pesan ini dikirim otomatis oleh Layanan Skrining Penyakit Tidak Menular Puskesmas Mabu'un`;
}

/**
 * Analyze all patients, detect clinical anomalies, and construct actionable WhatsApp reminders
 */
export function detectPatientAnomalies(patients: PatientData[]): PatientAnomaly[] {
  const anomalies: PatientAnomaly[] = [];

  patients.forEach((patient, idx) => {
    const sistol = parseFloat(patient.Sistol?.replace(",", ".") || "0");
    const diastol = parseFloat(patient.Diastol?.replace(",", ".") || "0");
    const imt = parseFloat(patient.IMT?.replace(",", ".") || "0");

    const reasons: string[] = [];
    let severity: AnomalySeverity = "normal";
    let category = "Normal";

    const tensiStr =
      sistol > 0 || diastol > 0 ? `${sistol > 0 ? sistol : "-"}/${diastol > 0 ? diastol : "-"}` : "";

    // 1. Cek Tekanan Darah (Tensi)
    if (sistol >= 160 || diastol >= 100) {
      severity = "high";
      category = "Hipertensi Derajat 2";
      reasons.push(
        `Tekanan darah Anda (${tensiStr} mmHg) tergolong Hipertensi Derajat 2. \nWajib kontrol rutin untuk pencegahan stroke dan penyakit jantung.`
      );
    } else if (sistol >= 140 || diastol >= 90) {
      severity = "high";
      category = "Hipertensi Derajat 1";
      reasons.push(
        `Tekanan darah Anda (${tensiStr} mmHg) tergolong Hipertensi Derajat 1. \nDisarankan evaluasi dan pemeriksaan ulang.`
      );
    } else if (sistol >= 130 || diastol >= 85) {
      severity = "medium";
      category = "Pre-Hipertensi";
      reasons.push(
        `Tekanan darah Anda (${tensiStr} mmHg) berada di batas tinggi (Pre-Hipertensi). \nDisarankan perbanyak aktivitas fisik dan kurangi konsumsi garam.`
      );
    }

    // 2. Cek IMT (Indeks Massa Tubuh)
    const validImt = !isNaN(imt) && imt > 0;
    if (validImt) {
      if (imt >= 27.0) {
        if (severity === "normal") severity = "medium";
        if (category === "Normal") category = "Obesitas Tk. 2";
        reasons.push(
          `Indeks Massa Tubuh (IMT ${imt}) tergolong Obesitas Tingkat 2. Disarankan konsultasi pola gizi seimbang.`
        );
      } else if (imt >= 25.0) {
        if (severity === "normal") severity = "medium";
        if (category === "Normal") category = "Overweight";
        reasons.push(
          `Indeks Massa Tubuh (IMT ${imt}) melebihi batas ideal (Kelebihan Berat Badan). Disarankan menjaga pola makan.`
        );
      }
    }

    // Hanya masukkan pasien jika terdeteksi Anomali (High atau Medium)
    if (severity !== "normal") {
      const formattedPhone = cleanPhoneNumber(patient.Telepon);
      const waMessage = buildWhatsAppMessage(
        patient.Nama,
        tensiStr,
        validImt ? String(imt) : "",
        reasons
      );

      const waUrl = formattedPhone
        ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(waMessage)}`
        : "";

      anomalies.push({
        id: `anomali-${idx}-${patient.NIK || idx}`,
        patient,
        severity,
        category,
        tensiStr,
        imtVal: validImt ? imt : null,
        reasons,
        recommendedAction:
          severity === "high" ? "Kontrol Ulang Segera" : "Konsultasi Gaya Hidup",
        formattedPhone,
        waMessage,
        waUrl,
        isSent: false,
      });
    }
  });

  // Urutkan yang High Severity (Hipertensi Tensi Tinggi) di urutan teratas
  return anomalies.sort((a, b) => {
    if (a.severity === "high" && b.severity !== "high") return -1;
    if (a.severity !== "high" && b.severity === "high") return 1;
    return 0;
  });
}

/**
 * Data Pasien Mock untuk demonstrasi dan pengujian langsung
 * Nomor HP sengaja nomor contoh, bukan nomor asli
 */
export const DEMO_PATIENTS: PatientData[] = [
  {
    NIK: "6309015003750002",
    Nama: "Ibu Siti Rahma (Uji Coba Hipertensi)",
    TanggalLahir: "10-03-1975",
    IMT: "24.14",
    Alamat: "Kelurahan Mabuun RT 02",
    Telepon: "080000000001",
    Sistol: "148",
    Diastol: "92",
    rawValues: [],
  },
  {
    NIK: "6309011508800001",
    Nama: "Bpk. Malka (Uji Coba Tensi Tinggi)",
    TanggalLahir: "15-08-1980",
    IMT: "28.4",
    Alamat: "Kelurahan Mabuun RT 05",
    Telepon: "080000000002",
    Sistol: "165",
    Diastol: "100",
    rawValues: [],
  },
  {
    NIK: "6309012211900003",
    Nama: "Ahmad Fauzi (Uji Coba Obesitas)",
    TanggalLahir: "22-11-1990",
    IMT: "29.8",
    Alamat: "Kelurahan Mabuun RT 08",
    Telepon: "080000000003",
    Sistol: "125",
    Diastol: "82",
    rawValues: [],
  },
];
