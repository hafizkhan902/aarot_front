"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, Star, Trash2, UploadCloud } from "lucide-react";
import { ApiError, uploadsApi } from "@/lib/api-client";
import { useToastStore } from "@/stores/toastStore";
import { Button } from "./Button";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

interface ProductImageUploaderProps {
  token: string | null;
  images: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}

export function ProductImageUploader({
  token,
  images,
  onChange,
  disabled = false,
}: ProductImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const showToast = useToastStore((s) => s.showToast);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [manualUrl, setManualUrl] = useState("");

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !token) return;
    setUploadError("");

    const selected = Array.from(fileList);
    if (selected.length > 10) {
      setUploadError("You can upload up to 10 images at a time.");
      return;
    }

    for (const file of selected) {
      if (!ALLOWED_TYPES.has(file.type)) {
        setUploadError(
          `"${file.name}" is not a supported image (JPEG, PNG, WebP, or AVIF).`
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setUploadError(`"${file.name}" exceeds the 5 MB size limit.`);
        return;
      }
    }

    setUploading(true);
    try {
      const res = await uploadsApi.uploadProductImages(token, selected);
      const uploadedUrls = res.items.map((item) => item.url).filter(Boolean);
      const deduped = Array.from(new Set([...images, ...uploadedUrls]));
      onChange(deduped);
      showToast(
        `Uploaded ${uploadedUrls.length} ${uploadedUrls.length === 1 ? "photo" : "photos"} to Cloudinary`
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Image upload failed. Check Cloudinary configuration.";
      setUploadError(msg);
      showToast(msg, "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleAddManualUrl = () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setUploadError("Image URL must start with http:// or https://");
      return;
    }
    setUploadError("");
    onChange(Array.from(new Set([...images, trimmed])));
    setManualUrl("");
    setShowUrlInput(false);
  };

  const handleRemove = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  const handleSetCover = (index: number) => {
    if (index === 0 || index >= images.length) return;
    const chosen = images[index];
    const rest = images.filter((_, i) => i !== index);
    onChange([chosen, ...rest]);
  };

  return (
    <div className="flex flex-col gap-3 rounded-[10px] border border-line-300 bg-porcelain-100 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[14px] font-semibold text-ink-900">
            Product Photos (Cloudinary)
          </p>
          <p className="text-[12px] text-slate-600">
            Upload JPEG, PNG, WebP, or AVIF photos (max 5 MB each). Stored securely
            via Cloudinary.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUrlInput((v) => !v)}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-green-600 hover:underline cursor-pointer"
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          {showUrlInput ? "Hide URL input" : "Add URL manually"}
        </button>
      </div>

      {/* Upload Trigger Box */}
      <div className="flex flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-green-600 bg-surface p-5 text-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          disabled={disabled || uploading || !token}
          onChange={(e) => handleFilesSelected(e.target.files)}
          className="sr-only"
          id="cloudinary-product-photo-input"
        />
        <UploadCloud className="h-7 w-7 text-green-600" aria-hidden="true" />
        <p className="text-[13px] font-semibold text-ink-900">
          {uploading
            ? "Uploading securely to Cloudinary..."
            : "Upload product photos from your device"}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || uploading || !token}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Uploading...
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              Select photos
            </>
          )}
        </Button>
      </div>

      {showUrlInput ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            placeholder="https://res.cloudinary.com/..."
            aria-label="External image URL"
            className="min-h-[40px] flex-1 rounded-[8px] border border-line-300 bg-surface px-3 text-[13px] text-ink-900 placeholder:text-slate-600 focus:border-green-600 focus:outline-none"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAddManualUrl}
          >
            Add URL
          </Button>
        </div>
      ) : null}

      {uploadError ? (
        <p
          role="alert"
          className="rounded-[8px] border border-brick-600 bg-surface px-3 py-2 text-[12px] font-semibold text-brick-600"
        >
          {uploadError}
        </p>
      ) : null}

      {/* Uploaded Photos Grid */}
      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group flex flex-col overflow-hidden rounded-[8px] border border-line-300 bg-surface"
            >
              <div className="relative aspect-square w-full bg-porcelain-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Product photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {idx === 0 ? (
                  <span className="absolute left-1.5 top-1.5 rounded-[6px] bg-green-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    Cover
                  </span>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-1 border-t border-line-300 p-1.5">
                {idx > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleSetCover(idx)}
                    title="Set as main cover photo"
                    className="inline-flex items-center gap-1 rounded-[6px] px-1.5 py-1 text-[11px] font-semibold text-green-600 hover:bg-porcelain-100 cursor-pointer"
                  >
                    <Star className="h-3 w-3" aria-hidden="true" />
                    Cover
                  </button>
                ) : (
                  <span className="px-1.5 text-[11px] text-slate-600">
                    Primary
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="flex h-7 w-7 items-center justify-center rounded-[6px] text-slate-600 hover:text-brick-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[12px] text-slate-600">
          No product photos attached yet.
        </p>
      )}
    </div>
  );
}
