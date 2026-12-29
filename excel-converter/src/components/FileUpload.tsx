import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, FileCheck, X } from "lucide-react";

interface FileUploadProps {
  onFileAccepted: (file: File) => void;
  onClear: () => void;
  currentFile: File | null;
  disabled?: boolean;
}

export function FileUpload({ onFileAccepted, onClear, currentFile, disabled = false }: FileUploadProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        onFileAccepted(acceptedFiles[0]);
      }
    },
    [onFileAccepted]
  );

  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    onDrop,
    accept: {
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
    },
    maxFiles: 1,
    disabled,
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (currentFile) {
    return (
      <div className="berhasil flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <FileCheck className="w-6 h-6 shrink-0" />
          <div className="min-w-0">
            <p className="m-0 font-medium truncate">{currentFile.name}</p>
            <p className="m-0 kecil angka">{formatFileSize(currentFile.size)}</p>
          </div>
        </div>
        {!disabled && (
          <button
            onClick={onClear}
            className="tutup"
            title="Ganti file"
            aria-label="Ganti file"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <div
        {...getRootProps()}
        className={`unggah ${isDragActive ? "unggah--seret" : ""} ${disabled ? "unggah--mati opacity-60" : ""}`}
      >
        <input {...getInputProps()} data-testid="file-input" />
        <div className="flex items-start gap-4">
          <UploadCloud className="w-7 h-7 mt-1 text-blue-600 shrink-0" />
          <div>
            {isDragActive ? (
              <p className="unggah-judul">Lepas file di sini...</p>
            ) : (
              <>
                <p className="unggah-judul">Seret file Excel ke sini</p>
                <p className="unggah-sub">
                  atau <span className="tautan">klik untuk memilih</span> · hanya file .xlsx yang didukung
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {fileRejections.length > 0 && (
        <p className="galat">File tidak valid. Hanya file .xlsx yang diterima.</p>
      )}
    </div>
  );
}
