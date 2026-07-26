import { useState, useRef, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import type { ImageCropData } from '@repo/shared';
import { uploadImage } from '../lib/api';
import { ImagePlus, X, Crop as CropIcon, Loader2 } from 'lucide-react';

interface ImageUploaderProps {
  imageUrl: string | null;
  cropData: ImageCropData | null;
  onImageChange: (imageUrl: string | null, cropData: ImageCropData | null) => void;
  storagePath?: string;
  compact?: boolean;
}

export function ImageUploader({
  imageUrl,
  cropData,
  onImageChange,
  storagePath = 'general',
  compact = false,
}: ImageUploaderProps) {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const [showCropper, setShowCropper] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [crop, setCrop] = useState<Crop>();
  const imgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // Initialize crop from existing cropData (with clamping for safety)
  useEffect(() => {
    if (cropData && showCropper) {
      const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
      const x = clamp(cropData.x, 1) * 100;
      const y = clamp(cropData.y, 1) * 100;
      const w = clamp(cropData.width, 1) * 100;
      const h = clamp(cropData.height, 1) * 100;
      setCrop({
        unit: '%',
        x,
        y,
        width: Math.min(w, 100 - x),
        height: Math.min(h, 100 - y),
      });
    }
  }, [cropData, showCropper]);

  const handleFileSelect = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    setLocalPreviewUrl(url);
    setPendingFile(file);
    setShowCropper(true);
    setCrop(undefined);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
    // Reset input so the same file can be re-selected
    e.target.value = '';
  };

  // Clipboard paste
  useEffect(() => {
    if (!showCropper && !imageUrl) {
      const handler = (e: ClipboardEvent) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (const item of items) {
          if (item.type.startsWith('image/')) {
            e.preventDefault();
            const file = item.getAsFile();
            if (file) handleFileSelect(file);
            break;
          }
        }
      };
      const el = dropZoneRef.current;
      if (el) {
        el.addEventListener('paste', handler as any);
        return () => el.removeEventListener('paste', handler as any);
      }
    }
  }, [showCropper, imageUrl, handleFileSelect]);

  // Drag & drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  const handleCropApply = async () => {
    if (!pendingFile && !imageUrl) return;

    // Calculate normalized crop data (0-1)
    let newCropData: ImageCropData | null = null;
    if (crop && crop.width > 0 && crop.height > 0) {
      newCropData = {
        x: crop.x / 100,
        y: crop.y / 100,
        width: crop.width / 100,
        height: crop.height / 100,
      };
    }

    // Upload if there's a new file
    if (pendingFile) {
      setUploading(true);
      try {
        const url = await uploadImage(pendingFile, storagePath);
        onImageChange(url, newCropData);
      } catch (err) {
        console.error('Failed to upload image:', err);
        alert(t('components.imageUploader.uploadFailed'));
      } finally {
        setUploading(false);
        setShowCropper(false);
        setPendingFile(null);
        if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl(null);
      }
    } else if (imageUrl) {
      // Re-cropping an existing image (no new upload)
      onImageChange(imageUrl, newCropData);
      setShowCropper(false);
    }
  };

  const handleCancelCrop = () => {
    setShowCropper(false);
    setPendingFile(null);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(null);
    setCrop(undefined);
  };

  const handleRemove = () => {
    onImageChange(null, null);
  };

  const handleRecrop = () => {
    setShowCropper(true);
    setLocalPreviewUrl(null);
    setPendingFile(null);
  };

  // Get the display image for cropped preview
  const getCroppedPreviewStyle = (): React.CSSProperties => {
    if (!cropData || !imageUrl) return {};
    return {
      objectFit: 'cover',
      objectPosition: `${cropData.x * 100}% ${cropData.y * 100}%`,
    };
  };

  // ── Cropper modal ────────────────────────────────────────────
  const renderCropperModal = () => {
    if (!showCropper) return null;
    const previewSrc = localPreviewUrl || imageUrl;
    if (!previewSrc) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="rounded-lg border-2 border-blue-300 bg-blue-50 p-6 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          <div className="mb-4 flex items-center justify-between border-b border-blue-200 pb-3">
            <span className="text-lg font-semibold text-blue-900">
              <CropIcon className="mr-2 inline h-5 w-5" />
              {t('components.imageUploader.title')}
            </span>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleCancelCrop}
                className="rounded-md bg-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300 transition"
              >
                {t('components.imageUploader.cancel')}
              </button>
              <button
                type="button"
                onClick={handleCropApply}
                disabled={uploading}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                    {t('components.imageUploader.uploading')}
                  </>
                ) : (
                  t('components.imageUploader.apply')
                )}
              </button>
            </div>
          </div>
          <div className="bg-white p-2 rounded-md border border-blue-100 flex justify-center">
            <ReactCrop
              crop={crop}
              onChange={(_pixelCrop, percentCrop) => setCrop(percentCrop)}
              className="max-h-[60vh]"
            >
              <img
                ref={imgRef}
                src={previewSrc}
                alt={t('components.imageUploader.cropPreview')}
                className="max-h-[60vh] max-w-full object-contain"
                style={{ display: 'block' }}
              />
            </ReactCrop>
          </div>
          <p className="mt-3 text-sm text-gray-600 text-center">
            {t('components.imageUploader.instructions')}
          </p>
        </div>
      </div>
    );
  };

  // ── Has image → show preview ─────────────────────────────────
  if (imageUrl) {
    if (compact) {
      return (
        <>
          <div className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-md border border-gray-300 shadow-sm">
            <img
              src={imageUrl}
              alt={t('components.imageUploader.optionImage')}
              className="h-full w-full object-cover"
              style={getCroppedPreviewStyle()}
            />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 transition group-hover:opacity-100">
              <button
                type="button"
                onClick={handleRecrop}
                className="p-1.5 text-white hover:text-blue-300 hover:bg-white/20 rounded-full transition"
                title={t('components.imageUploader.recrop')}
              >
                <CropIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="p-1.5 text-white hover:text-red-300 hover:bg-white/20 rounded-full transition"
                title={t('components.imageUploader.remove')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          {renderCropperModal()}
        </>
      );
    }

    return (
      <>
        <div className="relative inline-block">
          <div className="group relative overflow-hidden rounded-lg border border-gray-300 shadow-sm">
            <img
              src={imageUrl}
              alt={t('components.imageUploader.questionImage')}
              className="max-h-48 max-w-full object-cover"
              style={getCroppedPreviewStyle()}
            />
            <div className="absolute bottom-2 right-2 flex gap-1 opacity-0 transition group-hover:opacity-100">
              <button
                type="button"
                onClick={handleRecrop}
                className="rounded-md bg-black/70 p-2 text-white hover:bg-black/90 transition"
                title={t('components.imageUploader.recrop')}
              >
                <CropIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="rounded-md bg-black/70 p-2 text-white hover:bg-red-600 transition"
                title={t('components.imageUploader.removeImage')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
        {renderCropperModal()}
      </>
    );
  }

  // ── No image → drop zone ─────────────────────────────────────
  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-gray-300 text-gray-400 bg-gray-50 transition hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50"
          title={t('components.imageUploader.addImage')}
        >
          <ImagePlus className="h-6 w-6" />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleInputChange}
            className="hidden"
          />
        </button>
        {renderCropperModal()}
      </>
    );
  }

  return (
    <>
      <div
        ref={dropZoneRef}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        tabIndex={0}
        className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-6 text-center shadow-sm transition hover:border-blue-400 hover:bg-blue-50 focus:border-blue-400 focus:outline-none"
        onClick={() => fileInputRef.current?.click()}
      >
        <ImagePlus className="mb-2 h-8 w-8 text-gray-400" />
        <p className="text-sm text-gray-600">
          {t('components.imageUploader.dropzone')}<span className="font-medium text-blue-600">{t('components.imageUploader.pasteClipboard')}</span>
        </p>
        <p className="mt-1 text-xs text-gray-400">{t('components.imageUploader.supportedFormats')}</p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleInputChange}
          className="hidden"
        />
      </div>
      {renderCropperModal()}
    </>
  );
}
