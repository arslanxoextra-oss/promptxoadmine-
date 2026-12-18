const MAX_BYTES = 98 * 1024; // Strictly under 100 KB

export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode selected image.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export async function compressImageUnder100KB(
  file: File,
): Promise<CompressedImageResult> {
  const originalBytes = file.size;

  if (
    originalBytes <= MAX_BYTES &&
    (file.type === 'image/webp' || file.type === 'image/jpeg')
  ) {
    return { file, originalBytes, compressedBytes: originalBytes };
  }

  const img = await loadImageFromFile(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  const dimensionSteps = [1280, 1080, 880, 720, 560, 420];
  const qualitySteps = [0.82, 0.7, 0.58, 0.46, 0.34, 0.24];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image compression.');
  }

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  let bestBlob: Blob | null = null;
  let bestExt = 'webp';

  for (const maxDim of dimensionSteps) {
    const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualitySteps) {
      let blob = await canvasToBlob(canvas, 'image/webp', quality);
      let ext = 'webp';

      if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/jpeg', quality);
        ext = 'jpg';
      }

      if (!blob) continue;

      if (!bestBlob || blob.size < bestBlob.size) {
        bestBlob = blob;
        bestExt = ext;
      }

      if (blob.size <= MAX_BYTES) {
        const compressedFile = new File([blob], `${baseName}.${ext}`, {
          type: blob.type,
        });
        return {
          file: compressedFile,
          originalBytes,
          compressedBytes: compressedFile.size,
        };
      }
    }
  }

  if (!bestBlob) {
    throw new Error('Unable to compress image.');
  }

  const fallbackFile = new File([bestBlob], `${baseName}.${bestExt}`, {
    type: bestBlob.type,
  });
  return {
    file: fallbackFile,
    originalBytes,
    compressedBytes: fallbackFile.size,
  };
}
