import { AlertTriangle, UploadCloud, Download } from "lucide-react";

interface NotificationModalProps {
  visible: boolean;
  totalEmpty: number;
  totalInvalid: number;
  onReset: () => void;
  onContinue: () => void;
}

export function NotificationModal({
  visible,
  totalEmpty,
  totalInvalid,
  onReset,
  onContinue,
}: NotificationModalProps) {
  if (!visible) return null;

  return (
    <div className="lapis" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="dialog">
        <div className="dialog-kepala">
          <div>
            <p className="kop-instansi">Perhatian</p>
            <h2 id="modal-title">Terdapat Data Bermasalah</h2>
            <p className="m-0 text-sm text-gray-600">Ditemukan masalah pada data yang diupload</p>
          </div>
          <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
        </div>

        <div className="peringatan">
          {totalEmpty > 0 && (
            <p className="m-0">
              • <span className="font-semibold angka">{totalEmpty}</span> sel dengan data kosong
            </p>
          )}
          {totalInvalid > 0 && (
            <p className="m-0">
              • <span className="font-semibold angka">{totalInvalid}</span> sel dengan format salah (NIK / Tanggal / IMT)
            </p>
          )}
        </div>

        <div className="catatan">
          <p className="m-0 font-medium text-gray-800">Data bermasalah akan tetap dieksport:</p>
          <ul className="m-0 pl-0 list-none">
            <li>• Data kosong → sel kosong di template</li>
            <li>• Format salah → nilai asli (perbaiki manual)</li>
          </ul>
        </div>

        <div className="dialog-aksi">
          <button onClick={onReset} className="tombol tombol--garis">
            <UploadCloud className="w-4 h-4" />
            Upload Ulang
          </button>
          <button onClick={onContinue} className="tombol tombol--utama">
            <Download className="w-4 h-4" />
            Lanjut Export
          </button>
        </div>
      </div>
    </div>
  );
}
