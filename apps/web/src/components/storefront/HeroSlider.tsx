"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { HeroBannerDto } from "@/lib/api-types";

export function HeroSlider({ banners }: { banners: HeroBannerDto[] }) {
  const activeSlides = banners.filter((b) => b.isActive && b.imageUrl);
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
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, isDragging, total]);

  if (total === 0) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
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
      setActiveIndex((i) => (i >= total - 1 ? 0 : i + 1));
    } else if (dragOffsetPx > 45) {
      setActiveIndex((i) => (i <= 0 ? total - 1 : i - 1));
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
        "relative aspect-[16/9] w-full overflow-hidden rounded-[12px] border border-line-300 bg-porcelain-100 select-none touch-pan-y lg:aspect-auto lg:h-[380px]",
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
        {activeSlides.map((slide, idx) => (
          <Link
            key={`${slide.title}-${idx}`}
            href={slide.linkUrl || "/category/all"}
            draggable={false}
            className="relative h-full w-full shrink-0"
          >
            <Image
              src={slide.imageUrl}
              alt={slide.title}
              fill
              priority={idx === 0}
              draggable={false}
              sizes="(max-width: 1023px) 96vw, 90vw"
              className="object-cover pointer-events-none"
            />
          </Link>
        ))}
      </div>
    </div>
  );
}
