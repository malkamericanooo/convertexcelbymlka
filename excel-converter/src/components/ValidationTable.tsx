import { ColumnValidation, ValidationStatus } from "../types";

interface ValidationTableProps {
  validations: ColumnValidation[];
}

function StatusBadge({ status }: { status: ValidationStatus }) {
  if (status === "valid") {
    return <span className="tanda tanda--ok">✓ Lengkap & Valid</span>;
  }
  if (status === "empty") {
    return <span className="tanda tanda--awas">⚠ Ada Data Kosong</span>;
  }
  return <span className="tanda tanda--galat">✕ Format Salah</span>;
}

export function ValidationTable({ validations }: ValidationTableProps) {
  return (
    <div className="tabel-wadah">
      <table className="tabel">
        <thead>
          <tr>
            <th>Kolom</th>
            <th className="tengah">Data Kosong</th>
            <th className="tengah">Format Salah</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {validations.map((v, idx) => (
            <tr key={idx}>
              <td className="font-medium whitespace-nowrap">{v.column}</td>
              <td className="tengah angka">
                {v.emptyCount > 0 ? (
                  <span className="text-amber-600 font-semibold">{v.emptyCount}</span>
                ) : (
                  <span className="strip">0</span>
                )}
              </td>
              <td className="tengah angka">
                {v.invalidCount > 0 ? (
                  <span className="text-red-600 font-semibold">{v.invalidCount}</span>
                ) : (
                  <span className="strip">0</span>
                )}
              </td>
              <td>
                <StatusBadge status={v.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
