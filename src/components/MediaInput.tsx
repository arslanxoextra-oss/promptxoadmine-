import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import {
  compressImageUnder100KB,
  formatByteSize,
} from '../lib/imageCompressor';
import { uploadImageToFirebaseStorage } from '../lib/firestoreService';

interface MediaInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  aspectRatio: '16:9' | '4:5';
  storageFolder: 'post' | 'imagepost';
  required?: boolean;
  helperText?: string;
  placeholder?: string;
}

export function MediaInput({
  id,
  label,
  value,
  onChange,
  aspectRatio,
  storageFolder,
  required = false,
  helperText,
  placeholder = 'https://...',
}: MediaInputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [statusPhase, setStatusPhase] = useState<'idle' | 'compressing' | 'uploading'>('idle');
  const [progress, setProgress] = useState(0);
  const [compressionNote, setCompressionNote] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    setImageFailed(false);
  }, [value]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setUploadError(null);
    setCompressionNote(null);
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose an image file (PNG, JPG, WebP).');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setUploadError('Image exceeds 25 MB input limit.');
      return;
    }

    setStatusPhase('compressing');
    setProgress(0);
    try {
      const { file: compressedFile, originalBytes, compressedBytes } =
        await compressImageUnder100KB(file);

      setStatusPhase('uploading');
      const downloadUrl = await uploadImageToFirebaseStorage(
        compressedFile,
        storageFolder,
        (pct) => setProgress(pct),
      );
      onChange(downloadUrl);
      setCompressionNote(
        `Compressed ${formatByteSize(originalBytes)} -> ${formatByteSize(compressedBytes)} · Uploaded to Storage`,
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Failed to compress or upload image to Firebase Storage.',
      );
    } finally {
      setStatusPhase('idle');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const trimmedUrl = value.trim();
  const busy = statusPhase !== 'idle';
  const previewAspectClass =
    aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[4/5] max-w-[240px]';

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-slate-300">
          {label}
          {required && <span className="text-red-400 ml-0.5">*</span>}
        </label>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {statusPhase === 'compressing' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Compressing...</span>
              </>
            ) : statusPhase === 'uploading' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="tabular-nums">{progress}%</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Upload (&lt;100 KB)</span>
              </>
            )}
          </button>
          {trimmedUrl && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setCompressionNote(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              aria-label={`Clear ${label}`}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <input
        id={id}
        type="url"
        required={required}
        value={value}
        onChange={(e) => {
          setCompressionNote(null);
          onChange(e.target.value);
        }}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 text-sm font-mono bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      />

      {compressionNote && (
        <p className="text-xs font-mono tabular-nums text-emerald-400">
          {compressionNote}
        </p>
      )}
      {helperText && <p className="text-xs text-slate-400">{helperText}</p>}
      {uploadError && (
        <p role="alert" className="text-xs font-medium text-red-400">
          {uploadError}
        </p>
      )}

      <div
        className={`relative w-full overflow-hidden rounded-lg border border-slate-800 bg-slate-950 ${previewAspectClass}`}
      >
        {trimmedUrl && !imageFailed ? (
          <img
            src={trimmedUrl}
            alt={`${label} preview`}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-slate-500">
            <ImageIcon className="w-6 h-6 mb-1.5" />
            <span className="text-xs font-medium text-slate-400">
              {imageFailed
                ? 'Unable to load preview for this URL'
                : `${aspectRatio} Live Preview`}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
