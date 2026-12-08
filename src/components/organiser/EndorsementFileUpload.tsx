import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';

export const MAX_ENDORSEMENT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateEndorsementFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = !file.type || ALLOWED_MIME_TYPES.has(file.type.toLowerCase());

  if (!hasAllowedExtension || !hasAllowedMime) {
    return 'Unsupported file format. Please upload a PDF (.pdf), JPEG (.jpg, .jpeg), or PNG (.png) document.';
  }

  if (file.size === 0) {
    return 'The selected file is empty. Please choose a valid endorsement document.';
  }

  if (file.size > MAX_ENDORSEMENT_FILE_BYTES) {
    return `File size (${formatFileSize(file.size)}) exceeds the 10 MB limit. Please upload a smaller file.`;
  }

  return null;
}

interface EndorsementFileUploadProps {
  selectedFile: File | null;
  existingDocumentName?: string;
  onFileChange: (file: File | null) => void;
  disabled?: boolean;
}

export const EndorsementFileUpload: React.FC<EndorsementFileUploadProps> = ({
  selectedFile,
  existingDocumentName,
  onFileChange,
  disabled = false,
}) => {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Create and revoke temporary local object URL whenever selectedFile changes
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const openFilePicker = () => {
    if (disabled) return;
    inputRef.current?.click();
  };

  const handleIncomingFile = (file: File | undefined | null) => {
    if (!file) return;

    const error = validateEndorsementFile(file);
    if (error) {
      setValidationError(error);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      return;
    }

    setValidationError(null);
    onFileChange(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    handleIncomingFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0] ?? null;
    handleIncomingFile(file);
  };

  const handleRemoveFile = () => {
    setValidationError(null);
    onFileChange(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const isImage = Boolean(
    selectedFile &&
      (selectedFile.type.startsWith('image/') ||
        /\.(jpg|jpeg|png)$/i.test(selectedFile.name))
  );

  const isPdf = Boolean(
    selectedFile &&
      (selectedFile.type === 'application/pdf' || /\.pdf$/i.test(selectedFile.name))
  );

  return (
    <div>
      <label
        htmlFor={inputId}
        className="block text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
      >
        Endorsement Letter or Reference Note (Optional)
      </label>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={handleInputChange}
        disabled={disabled}
        className="sr-only"
      />

      {!selectedFile ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label="Upload endorsement letter or reference note"
          onClick={openFilePicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openFilePicker();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={[
            'mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition',
            isDragging
              ? 'border-[#15803D] bg-[#E3ECE6]/55 dark:border-[#34D399] dark:bg-[#10B981]/15'
              : 'border-[#CBD2DC] bg-[#FAF9F6] hover:border-[#15803D]/60 hover:bg-[#F3F5F8] dark:border-[#2C3444] dark:bg-[#151921]/80 dark:hover:border-[#34D399]/55 dark:hover:bg-[#1A202B]',
            disabled ? 'cursor-not-allowed opacity-60' : '',
          ].join(' ')}
        >
          <div className="surface-titanium-well flex h-10 w-10 items-center justify-center rounded-2xl text-[#15803D] dark:text-[#34D399]">
            <Upload className="h-4 w-4" />
          </div>

          <p className="mt-2.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Click to upload endorsement document{' '}
            <span className="font-normal text-[#6E6E73] dark:text-[#9CA3AF]">
              or drag and drop
            </span>
          </p>

          <p className="mt-1 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
            Supports PDF (.pdf), JPEG (.jpg, .jpeg), or PNG (.png) up to 10 MB
          </p>

          {existingDocumentName && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D4DAE3] bg-white px-3 py-0.5 text-[11px] text-[#6E6E73] dark:border-[#2C3444] dark:bg-[#1C222D] dark:text-[#9CA3AF]">
              <FileText className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
              <span>Previous reference: {existingDocumentName}</span>
            </p>
          )}
        </div>
      ) : (
        <div className="mt-1.5 rounded-2xl border border-[#15803D]/35 bg-[#E3ECE6]/45 p-4 dark:border-[#34D399]/35 dark:bg-[#10B981]/10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              {isImage && previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`Preview of ${selectedFile.name}`}
                  className="h-14 w-14 shrink-0 rounded-xl border border-[#D4DAE3] object-cover dark:border-[#2C3444]"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4DAE3] bg-white text-[#15803D] dark:border-[#2C3444] dark:bg-[#181D27] dark:text-[#34D399]">
                  <FileText className="h-5 w-5" />
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#15803D] dark:text-[#34D399]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Document ready for submission</span>
                </div>

                <p className="mt-0.5 truncate text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {selectedFile.name}
                </p>

                <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#9CA3AF]">
                  {isPdf ? 'PDF Document' : isImage ? 'Image File' : 'Document'} ·{' '}
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {previewUrl && (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Preview</span>
                </a>
              )}

              <button
                type="button"
                disabled={disabled}
                onClick={openFilePicker}
                className="surface-titanium inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#1D1D1F] transition hover:border-[#15803D]/45 hover:text-[#15803D] disabled:opacity-50 dark:text-[#F5F5F7] dark:hover:border-[#34D399]/45 dark:hover:text-[#34D399]"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Replace</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={handleRemoveFile}
                aria-label="Remove selected endorsement document"
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50/90 px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          className="mt-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
};
