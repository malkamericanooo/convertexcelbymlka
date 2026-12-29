import { useState, useMemo } from "react";
import { PatientData, PatientAnomaly } from "../types";
import {
  detectPatientAnomalies,
  cleanPhoneNumber,
  DEMO_PATIENTS,
} from "../utils/anomalyDetector";
import {
  MessageCircle,
  AlertTriangle,
  HeartPulse,
  CheckCircle2,
  ExternalLink,
  Eye,
  X,
  Search,
  PhoneCall,
  Activity,
  ArrowRight,
  Edit2,
  Settings,
  RotateCcw,
} from "lucide-react";

interface AnomalyNotificationTabProps {
  patients: PatientData[];
}

export function AnomalyNotificationTab({ patients }: AnomalyNotificationTabProps) {
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});
  const [selectedPreview, setSelectedPreview] = useState<PatientAnomaly | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSeverity, setFilterSeverity] = useState<"all" | "high" | "medium">("all");

  // Custom phone number overrides per patient
  const [phoneOverrides, setPhoneOverrides] = useState<Record<string, string>>({});
  const [editingPhoneId, setEditingPhoneId] = useState<string | null>(null);
  const [tempPhoneInput, setTempPhoneInput] = useState("");

  // Nomor uji coba: kosong = pesan ke nomor pasien. Kalau diisi, berlaku untuk semua baris.
  const [globalOverridePhone, setGlobalOverridePhone] = useState("");
  const testPhone = globalOverridePhone.trim();

  // Langsung tampilkan data contoh jika belum ada data upload
  const isDemo = patients.length === 0 || patients === DEMO_PATIENTS;
  const source = patients.length > 0 ? patients : DEMO_PATIENTS;
  const baseAnomalies = useMemo(() => detectPatientAnomalies(source), [source]);

  // Nomor tujuan per baris: nomor uji coba > yang diketik petugas > dari file
  const anomalies = useMemo(() => {
    return baseAnomalies.map((item) => {
      const activePhone = testPhone || (phoneOverrides[item.id] ?? item.patient.Telepon);
      const formattedPhone = cleanPhoneNumber(activePhone);
      const waUrl = formattedPhone
        ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(item.waMessage)}`
        : "";

      return { ...item, formattedPhone, waUrl, displayPhone: activePhone };
    });
  }, [baseAnomalies, phoneOverrides, testPhone]);

  // Filter based on search query and severity
  const filteredAnomalies = useMemo(() => {
    return anomalies.filter((item) => {
      const matchSearch =
        item.patient.Nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.patient.NIK.includes(searchQuery) ||
        (item.displayPhone || "").includes(searchQuery);

      const matchSeverity =
        filterSeverity === "all" ? true : item.severity === filterSeverity;

      return matchSearch && matchSeverity;
    });
  }, [anomalies, searchQuery, filterSeverity]);

  const totalHigh = anomalies.filter((a) => a.severity === "high").length;
  const totalMedium = anomalies.filter((a) => a.severity === "medium").length;
  const totalSent = Object.values(sentMap).filter(Boolean).length;

  const handleSendWhatsApp = (item: PatientAnomaly) => {
    if (!item.waUrl) return;
    // Kiriman uji coba tidak sampai ke pasien, jadi tidak ditandai terkirim
    if (!testPhone) setSentMap((prev) => ({ ...prev, [item.id]: true }));
    window.open(item.waUrl, "_blank", "noopener,noreferrer");
  };

  const startEditPhone = (id: string, currentVal: string) => {
    setEditingPhoneId(id);
    setTempPhoneInput(currentVal);
  };

  const saveEditPhone = (id: string) => {
    setPhoneOverrides((prev) => ({ ...prev, [id]: tempPhoneInput.trim() }));
    setEditingPhoneId(null);
  };

  return (
    <div>
      <section className="bagian">
        <div className="bagian-kepala">
          <h2>Skrining & Kirim WhatsApp Pasien</h2>
          <span className="tanda tanda--ok">Format Revisi Kepala Puskesmas</span>
        </div>
      </section>

      {isDemo && (
        <div role="note" className="peringatan">
          <strong>Data contoh.</strong> Ini bukan data pasien. Upload file di tab 1 untuk melihat pasien Anda.
        </div>
      )}

      <div className="catatan flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Settings className="w-5 h-5 text-blue-600 shrink-0" />
          <div>
            <strong className="text-gray-900">Nomor uji coba (opsional)</strong>
            <p className="m-0 kecil">Kosongkan agar pesan ke nomor pasien. Kalau diisi, semua pesan ke nomor ini.</p>
          </div>
        </div>
        <label className="flex items-center gap-2 w-full sm:w-auto">
          <span className="label">Nomor</span>
          <input
            type="text"
            value={globalOverridePhone}
            onChange={(e) => setGlobalOverridePhone(e.target.value)}
            placeholder="Kosong"
            className="isian isian--pendek angka"
          />
        </label>
      </div>

      {testPhone && (
        <div role="alert" className="peringatan">
          <strong>Mode uji coba:</strong> semua pesan dikirim ke nomor uji coba{" "}
          <b className="angka">{testPhone}</b>, bukan ke pasien.
        </div>
      )}

      {/* Ringkasan angka */}
      <dl className="rinci-daftar mt-7">
        <div className="rinci">
          <dt><Activity className="w-3.5 h-3.5 inline mr-1" />Total Pasien</dt>
          <dd>{source.length}</dd>
        </div>
        <div className="rinci rinci--merah">
          <dt><HeartPulse className="w-3.5 h-3.5 inline mr-1 text-red-600" />Hipertensi (Urgent)</dt>
          <dd>{totalHigh}</dd>
        </div>
        <div className="rinci rinci--kuning">
          <dt><AlertTriangle className="w-3.5 h-3.5 inline mr-1 text-amber-600" />Pre-Hipertensi / Obesitas</dt>
          <dd>{totalMedium}</dd>
        </div>
        <div className="rinci rinci--hijau">
          <dt><CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-emerald-600" />Pesan WA Dibuka</dt>
          <dd>{totalSent}</dd>
        </div>
      </dl>

      {/* Filter and Search Bar */}
      <div className="tab-daftar mt-7">
        <button onClick={() => setFilterSeverity("all")} className={`tab${filterSeverity === "all" ? " aktif" : ""}`}>
          Semua Anomali <span className="angka">{anomalies.length}</span>
        </button>
        <button onClick={() => setFilterSeverity("high")} className={`tab${filterSeverity === "high" ? " aktif" : ""}`}>
          🔴 Hipertensi <span className="angka">{totalHigh}</span>
        </button>
        <button onClick={() => setFilterSeverity("medium")} className={`tab${filterSeverity === "medium" ? " aktif" : ""}`}>
          🟡 Obesitas <span className="angka">{totalMedium}</span>
        </button>
        <div className="tab-ujung relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-[11px]" />
          <input
            type="text"
            placeholder="Cari nama, NIK, atau no HP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="cari cari--ikon"
          />
        </div>
      </div>

      {/* Anomaly Table */}
      {filteredAnomalies.length === 0 ? (
        <div className="py-10">
          <h3 className="m-0 font-serif text-lg text-gray-800">Tidak Ditemukan Pasien Anomali</h3>
          <p className="m-0 mt-1 text-sm text-gray-600 max-w-md">
            Semua pasien pada kriteria ini dalam batas normal, atau data belum dimuat. Klik tombol "✨ Muat Data Demo" di atas untuk mencoba alur WhatsApp!
          </p>
        </div>
      ) : (
        <div className="tabel-wadah">
          <table className="tabel tabel--kartu">
            <thead>
              <tr>
                <th>Nama Pasien & NIK</th>
                <th>No. WhatsApp (Bebas Edit)</th>
                <th>Pengukuran Klinis</th>
                <th>Reason Why (Alasan Klinis)</th>
                <th className="tengah">Status</th>
                <th className="tengah">Aksi Pengingat</th>
              </tr>
            </thead>
            <tbody>
              {filteredAnomalies.map((item) => {
                const isSent = !!sentMap[item.id];
                const isHigh = item.severity === "high";
                const isEditingThisPhone = editingPhoneId === item.id;

                return (
                  <tr key={item.id}>
                    {/* Nama & NIK */}
                    <td className="sel-penuh">
                      <div className="font-medium">{item.patient.Nama || "(Tanpa Nama)"}</div>
                      <div className="nik">
                        NIK: {item.patient.NIK || "-"} | {item.patient.Alamat || "-"}
                      </div>
                    </td>

                    {/* No. WhatsApp (Editable) */}
                    <td data-label="No. WhatsApp">
                      {isEditingThisPhone ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={tempPhoneInput}
                            onChange={(e) => setTempPhoneInput(e.target.value)}
                            placeholder="08xxxxxxxxxx"
                            className="isian isian--pendek angka"
                            autoFocus
                          />
                          <button onClick={() => saveEditPhone(item.id)} className="tombol tombol--kecil">
                            Simpan
                          </button>
                          <button onClick={() => setEditingPhoneId(null)} className="tutup" aria-label="Batal">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 group">
                          {item.displayPhone ? (
                            <div className="flex items-center gap-1.5 angka">
                              <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{item.displayPhone}</span>
                            </div>
                          ) : (
                            <span className="text-red-600 italic text-xs">Belum ada nomor</span>
                          )}

                          {!testPhone && (
                            <>
                              <button
                                onClick={() => startEditPhone(item.id, item.displayPhone || "")}
                                title="Edit nomor pasien ini"
                                className="sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-400 hover:text-blue-600 transition-opacity"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>

                              {phoneOverrides[item.id] !== undefined && (
                                <button
                                  onClick={() => {
                                    const copy = { ...phoneOverrides };
                                    delete copy[item.id];
                                    setPhoneOverrides(copy);
                                  }}
                                  title="Reset ke nomor default"
                                  className="p-1 text-gray-400 hover:text-red-600"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Parameter */}
                    <td data-label="Pengukuran">
                      <div className="space-y-1">
                        {item.tensiStr && (
                          <span className={`tanda ${isHigh ? "tanda--galat" : "tanda--awas"}`}>
                            Tensi: {item.tensiStr} mmHg
                          </span>
                        )}
                        {item.imtVal && (
                          <div>
                            <span className="tanda tanda--pelan">IMT: {item.imtVal}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Reason Why */}
                    <td className="max-w-sm sel-penuh" data-label="Alasan Klinis">
                      <div className="space-y-1">
                        <span className={`tanda ${isHigh ? "tanda--galat" : "tanda--awas"} uppercase text-[11px]`}>
                          {item.category}
                        </span>
                        <p className="m-0 text-xs text-gray-600 leading-relaxed">{item.reasons[0]}</p>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="tengah" data-label="Status">
                      {isSent ? (
                        <span className="tanda tanda--ok">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Sudah Dibuka
                        </span>
                      ) : (
                        <span className="tanda tanda--pelan">Belum Dikirim</span>
                      )}
                    </td>

                    {/* Aksi */}
                    <td className="tengah sel-aksi">
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          onClick={() => setSelectedPreview(item)}
                          title="Pratinjau Pesan"
                          aria-label="Pratinjau Pesan"
                          className="tombol tombol--kecil"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleSendWhatsApp(item)}
                          disabled={!item.formattedPhone}
                          className={`tombol tombol--kecil ${isSent ? "" : "tombol--isi"}`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{!item.formattedPhone ? "Tidak ada nomor" : isSent ? "Kirim Ulang" : "Kirim WA"}</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Message Preview Modal */}
      {selectedPreview && (
        <div className="lapis" role="dialog" aria-modal="true">
          <div className="dialog">
            <div className="dialog-kepala">
              <div>
                <p className="kop-instansi">Pratinjau Pesan WhatsApp Resmi Puskesmas Mabu'un</p>
                <h2>{selectedPreview.patient.Nama}</h2>
              </div>
              <button onClick={() => setSelectedPreview(null)} className="tutup" aria-label="Tutup">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="m-0 text-sm text-gray-600">
              {testPhone ? "Nomor uji coba (bukan pasien): " : "Target: "}
              <span className="angka text-gray-900">{selectedPreview.displayPhone || "Tanpa Nomor"}</span>
            </p>

            <div className="pesan">{selectedPreview.waMessage}</div>

            <div className="dialog-aksi">
              <button onClick={() => setSelectedPreview(null)} className="tombol tombol--garis">
                Tutup
              </button>
              <button
                onClick={() => {
                  handleSendWhatsApp(selectedPreview);
                  setSelectedPreview(null);
                }}
                disabled={!selectedPreview.formattedPhone}
                className="tombol tombol--utama"
              >
                <span>{selectedPreview.formattedPhone ? "Buka di WhatsApp Web" : "Tidak ada nomor"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
