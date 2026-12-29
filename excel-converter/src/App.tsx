import { useState, useCallback, useMemo } from "react";
import { saveAs } from "file-saver";
import { FileUpload } from "./components/FileUpload";
import { PreviewTable } from "./components/PreviewTable";
import { ValidationTable } from "./components/ValidationTable";
import { NotificationModal } from "./components/NotificationModal";
import { AnomalyNotificationTab } from "./components/AnomalyNotificationTab";
import { readExcelFile, validatePatients, exportToTemplate, WrongReportError } from "./utils/excelProcessor";
import { DEMO_PATIENTS, detectPatientAnomalies } from "./utils/anomalyDetector";
import { PatientData, ProcessResult, AppStep, NotificationState } from "./types";
import {
  Download,
  RefreshCw,
  MessageCircle,
  Sparkles,
  FileCheck2,
} from "lucide-react";

interface ProgressState {
  pct: number;
  label: string;
}

function ProgressBar({ pct, label }: ProgressState) {
  return (
    <div className="mt-4 space-y-1.5">
      <div className="flex justify-between items-center text-sm">
        <span className="font-medium text-blue-700">{label}</span>
        <span className="angka kecil">{pct}%</span>
      </div>
      <div className="progres">
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"convert" | "whatsapp">("convert");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [step, setStep] = useState<AppStep>("upload");
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressState>({ pct: 0, label: "" });
  const [notification, setNotification] = useState<NotificationState>({
    visible: false,
    totalEmpty: 0,
    totalInvalid: 0,
  });
  const [downloadBlob, setDownloadBlob] = useState<Blob | null>(null);
  const [wrongReport, setWrongReport] = useState(false);
  const [skippedColumns, setSkippedColumns] = useState<string[]>([]);
  // Ganti data = tab WhatsApp mulai dari nol (status terkirim & nomor ketikan)
  const [dataId, setDataId] = useState(0);

  // Count detected anomalies
  const anomalyCount = useMemo(() => {
    if (!result?.patients) return 0;
    return detectPatientAnomalies(result.patients).length;
  }, [result?.patients]);

  const handleFileAccepted = useCallback((file: File) => {
    setUploadedFile(file);
    setError(null);
    setResult(null);
    setDownloadBlob(null);
    setSkippedColumns([]);
    setDataId((n) => n + 1);
    setProgress({ pct: 0, label: "" });
  }, []);

  const handleProcess = async () => {
    if (!uploadedFile) return;
    setStep("processing");
    setError(null);
    setWrongReport(false);

    try {
      setProgress({ pct: 10, label: "Membaca file Excel..." });
      const patients = await readExcelFile(uploadedFile);

      setProgress({ pct: 55, label: "Memvalidasi data..." });
      await new Promise((r) => setTimeout(r, 80));
      const validation = validatePatients(patients);

      setProgress({ pct: 80, label: "Selesai membaca & validasi" });
      await new Promise((r) => setTimeout(r, 80));

      const processResult: ProcessResult = { patients, validation };
      setResult(processResult);

      const { totalEmpty, totalInvalid } = validation;
      if (totalEmpty > 0 || totalInvalid > 0) {
        setStep("validated");
        setNotification({ visible: true, totalEmpty, totalInvalid });
        setProgress({ pct: 80, label: "" });
      } else {
        await runExport(patients);
      }
    } catch (err) {
      setWrongReport(err instanceof WrongReportError);
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memproses file.");
      setStep("upload");
      setProgress({ pct: 0, label: "" });
    }
  };

  const runExport = async (patients: PatientData[]) => {
    setStep("exporting");
    setNotification((prev) => ({ ...prev, visible: false }));
    setProgress({ pct: 85, label: "Memuat template warna..." });

    try {
      await new Promise((r) => setTimeout(r, 100));
      setProgress({ pct: 92, label: "Menulis data ke template..." });
      setSkippedColumns([]);
      const blob = await exportToTemplate(patients, setSkippedColumns);
      setProgress({ pct: 100, label: "File siap didownload!" });
      setDownloadBlob(blob);
      setStep("done");
    } catch (err) {
      setWrongReport(false);
      setError(err instanceof Error ? err.message : "Gagal membuat file export.");
      setStep("validated");
      setProgress({ pct: 80, label: "" });
    }
  };

  const handleLoadDemo = () => {
    const validation = validatePatients(DEMO_PATIENTS);
    setResult({
      patients: DEMO_PATIENTS,
      validation,
    });
    setActiveTab("whatsapp");
    setDataId((n) => n + 1);
    setError(null);
  };

  const handleModalReset = () => {
    setUploadedFile(null);
    setResult(null);
    setError(null);
    setDownloadBlob(null);
    setNotification({ visible: false, totalEmpty: 0, totalInvalid: 0 });
    setProgress({ pct: 0, label: "" });
    setStep("upload");
  };

  const handleModalContinue = () => {
    if (result) void runExport(result.patients);
  };

  const handleDownload = () => {
    if (!downloadBlob) return;
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const filename = `REKAP_PASIEN_PUSKESMAS_${dd}${mm}${yyyy}.xlsx`;
    saveAs(downloadBlob, filename);
  };

  const handleReset = () => {
    setUploadedFile(null);
    setResult(null);
    setError(null);
    setDownloadBlob(null);
    setNotification({ visible: false, totalEmpty: 0, totalInvalid: 0 });
    setProgress({ pct: 0, label: "" });
    setStep("upload");
  };

  const isProcessing = step === "processing" || step === "exporting";

  return (
    <div className="halaman halaman--lebar">
      <header className="kop">
        <div>
          <p className="kop-instansi">Puskesmas Mabu'un · Excel Converter</p>
          <h1>Konversi Data Pasien PTM</h1>
          <p className="kop-lead">
            Ubah file data pasien bulanan menjadi template rekap berwarna, lalu skrining pasien tensi tinggi atau obesitas
            dan kirimi pengingat WhatsApp resmi.
          </p>
        </div>
        <p className="kop-privasi">File diproses di browser ini saja. Data pasien tidak dikirim ke server.</p>
      </header>

      <nav className="tab-daftar">
        <button onClick={() => setActiveTab("convert")} className={`tab${activeTab === "convert" ? " aktif" : ""}`}>
          <FileCheck2 className="w-4 h-4" />
          <span>1. Konversi Template Excel</span>
        </button>
        <button onClick={() => setActiveTab("whatsapp")} className={`tab${activeTab === "whatsapp" ? " aktif" : ""}`}>
          <MessageCircle className="w-4 h-4" />
          <span>2. Skrining & WhatsApp Pasien</span>
          {anomalyCount > 0 && <span className="tanda tanda--galat">{anomalyCount}</span>}
        </button>
        <div className="tab-ujung">
          <button onClick={handleLoadDemo} className="tombol tombol--kecil">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Demo Data</span>
          </button>
        </div>
      </nav>

      {/* Ketentuan & kebijakan data: selalu terlihat sebelum memakai alat */}
      <div role="note" className="peringatan">
        <strong>Sebelum memakai:</strong> alat ini khusus petugas kesehatan dan kader yang berwenang. Kami (pengembang){' '}
        <b>tidak menyimpan, tidak melihat, dan tidak memakai data warga</b>: file diproses di browser Anda dan tidak dikirim
        ke server. Penanggung jawab data adalah <b>instansi kesehatan</b> pengguna. Hasil otomatis bisa keliru, wajib diperiksa.{' '}
        <a href="/kebijakan.html">Baca ketentuan &amp; kebijakan data</a>
      </div>

      <main>
        {error && (
          <div className="galat">
            <strong>Error:</strong> {error}
            {wrongReport && (
              <>
                {" "}
                <a href="https://dailytrackerpkmmabuun.vercel.app/" target="_blank" rel="noopener noreferrer">
                  Buka Daily Tracker
                </a>
              </>
            )}
          </div>
        )}

        {/* TAB 1: CONVERT EXCEL */}
        {activeTab === "convert" && (
          <div>
            <section className="bagian">
              <div className="bagian-kepala">
                <h2><span className="bagian-no">1</span>Upload File Data Pasien Bulanan</h2>
                <a href="/SAMPLE_TEST_PASIEN_ANOMALI.xlsx" download className="tautan text-sm inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" />
                  Download File Contoh Uji Coba (.xlsx)
                </a>
              </div>
              <div className="bagian-isi">
                <FileUpload
                  onFileAccepted={handleFileAccepted}
                  onClear={handleReset}
                  currentFile={uploadedFile}
                  disabled={isProcessing}
                />

                {uploadedFile && step === "upload" && (
                  <div className="mt-4">
                    <button onClick={() => void handleProcess()} className="tombol tombol--utama">
                      ⚙️ Proses & Skrining File
                    </button>
                  </div>
                )}

                {isProcessing && progress.pct > 0 && (
                  <ProgressBar pct={progress.pct} label={progress.label} />
                )}
              </div>
            </section>

            {/* Notification if anomalies detected */}
            {result && anomalyCount > 0 && (
              <div className="berhasil flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <strong>Terdeteksi {anomalyCount} Pasien Anomali (Tensi Tinggi / Obesitas)!</strong>
                  <p className="m-0">Anda dapat meninjau dan mengirim pengingat WhatsApp resmi ke pasien terkait.</p>
                </div>
                <button onClick={() => setActiveTab("whatsapp")} className="tombol tombol--garis">
                  <MessageCircle className="w-4 h-4" />
                  Buka Tab WhatsApp Pasien →
                </button>
              </div>
            )}

            {result && (
              <>
                <section className="bagian">
                  <div className="bagian-kepala">
                    <h2><span className="bagian-no">2</span>Preview Data Pasien (5 Baris Pertama)</h2>
                  </div>
                  <div className="bagian-isi">
                    <PreviewTable patients={result.patients.slice(0, 5)} />
                  </div>
                </section>

                <section className="bagian">
                  <div className="bagian-kepala">
                    <h2><span className="bagian-no">3</span>Hasil Validasi Kolom</h2>
                    <span className="bagian-info">
                      Data valid: <b className="angka text-green-700">{result.validation.validRows} baris</b>
                      {" · "}Data bermasalah: <b className="angka text-red-600">{result.validation.problematicRows} baris</b>
                    </span>
                  </div>
                  <div className="bagian-isi">
                    <ValidationTable validations={result.validation.columnValidations} />
                  </div>
                </section>
              </>
            )}

            {step === "done" && downloadBlob && (
              <section className="bagian">
                <div className="bagian-kepala">
                  <h2><span className="bagian-no">4</span>Download Hasil Template Berwarna</h2>
                </div>
                <div className="bagian-isi">
                  {progress.pct === 100 && (
                    <ProgressBar pct={100} label={progress.label} />
                  )}
                  {skippedColumns.length > 0 && (
                    <div role="alert" className="peringatan">
                      <strong>Kolom tidak ikut disalin:</strong> {skippedColumns.join(", ")}. Periksa file hasil.
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-3 mt-5">
                    <button onClick={handleDownload} className="tombol tombol--utama">
                      <Download className="w-4 h-4" />
                      Download Rekap Pasien (.xlsx)
                    </button>
                    <button onClick={handleReset} className="tombol tombol--garis">
                      <RefreshCw className="w-4 h-4" />
                      Proses File Baru
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: WHATSAPP NOTIFICATION TAB */}
        {activeTab === "whatsapp" && (
          <AnomalyNotificationTab
            key={dataId}
            patients={result?.patients || []}
          />
        )}
      </main>

      <footer className="kaki">
        <p>Data diproses sepenuhnya di browser — tidak ada data yang dikirim ke server.</p>
        <p>
          <a href="/kebijakan.html">Ketentuan &amp; kebijakan data</a> · Penanggung jawab data: instansi kesehatan pengguna
        </p>
      </footer>

      <NotificationModal
        visible={notification.visible}
        totalEmpty={notification.totalEmpty}
        totalInvalid={notification.totalInvalid}
        onReset={handleModalReset}
        onContinue={handleModalContinue}
      />
    </div>
  );
}
