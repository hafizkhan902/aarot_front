"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface BannerSlide {
  _id?: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  linkUrl?: string;
  ctaText?: string;
  isActive?: boolean;
}

export function HeroSlider({ banners }: { banners: BannerSlide[] }) {
  const activeSlides = banners.filter((b) => b.isActive !== false && b.imageUrl);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef<number | null>(null);
  const draggedRef = useRef(false);

  const total = activeSlides.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;

  useEffect(() => {
    if (paused || isDragging || total <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((i) => (i >= total - 1 ? 0 : i + 1));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused, isDragging, total]);

  if (total === 0) return null;

  const goPrev = () => {
    setActiveIndex((i) => (i <= 0 ? total - 1 : i - 1));
  };

  const goNext = () => {
    setActiveIndex((i) => (i >= total - 1 ? 0 : i + 1));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    startXRef.current = e.clientX;
    draggedRef.current = false;
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null) return;
    const delta = e.clientX - startXRef.current;
    if (Math.abs(delta) > 8) {
      draggedRef.current = true;
    }
    setDragOffsetPx(delta);
  };

  const finishDrag = () => {
    if (!isDragging) return;
    if (dragOffsetPx < -45) {
      goNext();
    } else if (dragOffsetPx > 45) {
      goPrev();
    }
    startXRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const handleClickCapture = (e: React.MouseEvent) => {
    if (draggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      draggedRef.current = false;
    }
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        finishDrag();
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClickCapture={handleClickCapture}
      role="region"
      aria-roledescription="carousel"
      aria-label="Promotional banners"
      className={[
        "relative aspect-[16/7] min-h-[180px] w-full overflow-hidden rounded-[12px] border border-line-300 bg-porcelain-100 select-none touch-pan-y lg:aspect-auto lg:h-[360px]",
        isDragging ? "cursor-grabbing" : "cursor-grab",
      ].join(" ")}
    >
      <div
        className={[
          "flex h-full w-full",
          isDragging ? "" : "transition-transform duration-200 ease-out",
        ].join(" ")}
        style={{
          transform: `translate3d(calc(-${safeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
        }}
      >
        {activeSlides.map((slide, idx) => {
          const hasCaption = Boolean(slide.subtitle?.trim() || slide.ctaText?.trim());
          return (
            <Link
              key={slide._id || `${slide.title}-${idx}`}
              href={slide.linkUrl?.trim() || "/category/all"}
              draggable={false}
              className="relative h-full w-full shrink-0"
            >
              <Image
                src={slide.imageUrl}
                alt={slide.title}
                fill
                priority={idx === 0}
                draggable={false}
                sizes="(max-width: 1023px) 96vw, 1280px"
                className="pointer-events-none object-cover"
              />
              {hasCaption ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 bg-gradient-to-t from-ink-900/80 via-ink-900/35 to-transparent px-4 py-4 sm:px-6 sm:py-5">
                  <div className="max-w-[640px] text-white">
                    <p className="font-display text-[18px] font-extrabold leading-tight text-white sm:text-[26px]">
                      {slide.title}
                    </p>
                    {slide.subtitle ? (
                      <p className="mt-1 line-clamp-2 text-[12px] text-white/90 sm:text-[14px]">
                        {slide.subtitle}
                      </p>
                    ) : null}
                  </div>
                  {slide.ctaText ? (
                    <span className="inline-flex min-h-[36px] shrink-0 items-center rounded-[8px] bg-marigold-400 px-3.5 text-[13px] font-semibold text-ink-900 sm:min-h-[40px] sm:px-4 sm:text-[14px]">
                      {slide.ctaText}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </Link>
          );
        })}
      </div>

      {total > 1 ? (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous promotional banner"
            className="absolute left-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line-300 bg-surface/90 text-ink-900 hover:border-green-600 hover:text-green-600 sm:flex cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next promotional banner"
            className="absolute right-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line-300 bg-surface/90 text-ink-900 hover:border-green-600 hover:text-green-600 sm:flex cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="absolute bottom-3 right-4 z-10 flex items-center gap-1.5 rounded-full border border-line-300/60 bg-surface/90 px-2 py-1">
            {activeSlides.map((slide, idx) => (
              <button
                key={slide._id || idx}
                type="button"
                aria-label={`View banner ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={[
                  "h-2 rounded-full transition-all duration-150 cursor-pointer",
                  idx === safeIndex
                    ? "w-5 bg-green-600"
                    : "w-2 bg-line-300 hover:bg-slate-600",
                ].join(" ")}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
