import { PatientData } from "../types";

interface PreviewTableProps {
  patients: PatientData[];
}

const COLUMNS: { key: keyof PatientData; label: string }[] = [
  { key: "NIK", label: "NIK" },
  { key: "Nama", label: "Nama Pasien" },
  { key: "TanggalLahir", label: "Tanggal Lahir" },
  { key: "IMT", label: "IMT" },
  { key: "Alamat", label: "Alamat" },
  { key: "Telepon", label: "Telepon" },
];

export function PreviewTable({ patients }: PreviewTableProps) {
  if (patients.length === 0) {
    return <p className="catatan">Tidak ada data untuk ditampilkan.</p>;
  }

  return (
    <div className="tabel-wadah">
      <table className="tabel">
        <thead>
          <tr>
            <th>No.</th>
            {COLUMNS.map((col) => (
              <th key={col.key}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {patients.map((patient, idx) => (
            <tr key={idx}>
              <td className="redup angka">{idx + 1}</td>
              {COLUMNS.map((col) => {
                const val = patient[col.key];
                const display = typeof val === "string" ? val : "";
                return (
                  <td
                    key={col.key}
                    className={`max-w-[180px] truncate ${col.key === "NIK" || col.key === "Telepon" ? "nik" : ""}`}
                    title={display}
                  >
                    {display || <span className="strip">—</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
