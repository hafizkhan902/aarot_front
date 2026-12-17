"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Package, X, ZoomIn } from "lucide-react";
import type { ProductImage } from "@/lib/types";

export function ProductGallery({ images }: { images: ProductImage[] }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  if (images.length === 0) {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-[12px] border border-line-300 bg-porcelain-100 text-slate-600">
        <Package className="h-14 w-14" aria-hidden="true" />
        <p className="text-[13px]">No product image uploaded</p>
      </div>
    );
  }

  const goPrev = () =>
    setActiveIdx((i) => (i === 0 ? images.length - 1 : i - 1));
  const goNext = () =>
    setActiveIdx((i) => (i === images.length - 1 ? 0 : i + 1));

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || images.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 40) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  const current = images[activeIdx] ?? images[0];

  return (
    <div className="flex flex-col gap-3">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative aspect-square w-full overflow-hidden rounded-[12px] border border-line-300 bg-porcelain-100"
      >
        <Image
          src={current.url}
          alt={current.alt}
          fill
          priority
          sizes="(max-width: 1023px) 94vw, 48vw"
          className="object-cover"
        />

        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label="Zoom product photo"
          className="absolute bottom-3 right-3 flex h-[44px] w-[44px] items-center justify-center rounded-[8px] border border-line-300 bg-surface/95 text-ink-900 hover:border-green-600 cursor-pointer"
        >
          <ZoomIn className="h-5 w-5" aria-hidden="true" />
        </button>

        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-2.5 top-1/2 flex h-[44px] w-[44px] -translate-y-1/2 items-center justify-center rounded-[8px] border border-line-300 bg-surface/95 text-ink-900 hover:border-green-600 cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-2.5 top-1/2 flex h-[44px] w-[44px] -translate-y-1/2 items-center justify-center rounded-[8px] border border-line-300 bg-surface/95 text-ink-900 hover:border-green-600 cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>

      {images.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {images.map((img, idx) => (
            <button
              key={`${img.url}-${idx}`}
              type="button"
              onClick={() => setActiveIdx(idx)}
              aria-label={`View photo ${idx + 1}`}
              aria-pressed={idx === activeIdx}
              className={[
                "relative h-16 w-16 shrink-0 overflow-hidden rounded-[8px] border bg-porcelain-100 cursor-pointer",
                idx === activeIdx
                  ? "border-2 border-green-600"
                  : "border-line-300 hover:border-green-600",
              ].join(" ")}
            >
              <Image
                src={img.url}
                alt={img.alt}
                fill
                sizes="64px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      {zoomOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed product photo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/85 p-4 animate-fade-in"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoomed photo"
            className="fixed right-4 top-4 flex h-[44px] w-[44px] items-center justify-center rounded-[8px] border border-line-300 bg-surface text-ink-900 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <div
            className="relative aspect-square w-full max-w-[760px] overflow-hidden rounded-[12px] border border-line-300 bg-porcelain-100"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={current.url}
              alt={current.alt}
              fill
              sizes="95vw"
              className="object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
