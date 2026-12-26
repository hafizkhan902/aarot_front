"use client";

import React from "react";
import Link from "next/link";
import { SITE_CONFIG } from "@/lib/config";
import { SECTORS } from "@/lib/sectors";
import { useAppDataStore } from "@/stores/appDataStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";

const footerLinkClass =
  "inline-flex items-center py-0.5 text-slate-600 transition-colors duration-150 hover:text-green-600 hover:underline underline-offset-4";

export function Footer() {
  const categories = useAppDataStore((s) => s.categories);
  const settings = useSiteSettingsStore((s) => s.settings);

  const siteName = settings?.siteName || SITE_CONFIG.name;
  const tagline = settings?.tagline || SITE_CONFIG.tagline;
  const socialLinks = settings?.socialLinks;

  return (
    <footer className="mt-10 border-t border-line-300 bg-surface">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-5 lg:px-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
          {/* Brand & Socials */}
          <div className="col-span-2 lg:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center font-display text-[26px] font-extrabold tracking-tight text-green-600 transition-opacity duration-150 hover:opacity-85"
            >
              <span>{siteName.toLowerCase()}</span>
              <span className="text-marigold-400" aria-hidden="true">
                .
              </span>
            </Link>
            <p className="mt-3 text-[14px] text-slate-600">{tagline}</p>

            {(socialLinks?.facebook || socialLinks?.instagram || socialLinks?.linkedin) ? (
              <div className="mt-4 flex items-center gap-2.5">
                {socialLinks.facebook ? (
                  <a
                    href={socialLinks.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow on Facebook"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line-300 bg-porcelain-100 text-ink-900 transition-colors duration-150 hover:border-green-600 hover:bg-green-600 hover:text-white"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                      className="h-4 w-4"
                    >
                      <path d="M13.5 21v-8.2h2.76l.41-3.2H13.5V7.56c0-.93.26-1.56 1.59-1.56h1.7V3.14c-.29-.04-1.3-.14-2.48-.14-2.45 0-4.13 1.5-4.13 4.24V9.6H7.4v3.2h2.78V21h3.32Z" />
                    </svg>
                  </a>
                ) : null}
                {socialLinks.instagram ? (
                  <a
                    href={socialLinks.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow on Instagram"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line-300 bg-porcelain-100 text-ink-900 transition-colors duration-150 hover:border-green-600 hover:bg-green-600 hover:text-white"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="h-4 w-4"
                    >
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                  </a>
                ) : null}
                {socialLinks.linkedin ? (
                  <a
                    href={socialLinks.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow on LinkedIn"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line-300 bg-porcelain-100 text-ink-900 transition-colors duration-150 hover:border-green-600 hover:bg-green-600 hover:text-white"
                  >
                    <span className="text-[12px] font-bold">in</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Information */}
          <div>
            <h3 className="font-sans text-[14px] font-semibold text-ink-900">
              Information
            </h3>
            <ul className="mt-3 flex flex-col gap-2 text-[14px]">
              <li>
                <Link href="/" className={footerLinkClass}>
                  Home
                </Link>
              </li>
              <li>
                <Link href="/category/all" className={footerLinkClass}>
                  All Products
                </Link>
              </li>
              {SECTORS.map((sec) => (
                <li key={sec.slug}>
                  <Link href={`/sector/${sec.slug}`} className={footerLinkClass}>
                    <span className="font-bn">{sec.label}</span>
                    <span className="ml-1.5 text-[12px] text-slate-600">
                      ({sec.englishLabel})
                    </span>
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/order-lookup" className={footerLinkClass}>
                  Track Order
                </Link>
              </li>
              <li>
                <Link href="/help#contact" className={footerLinkClass}>
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Shop By (Live Categories from Backend) */}
          <div>
            <h3 className="font-sans text-[14px] font-semibold text-ink-900">
              Categories
            </h3>
            {categories.length === 0 ? (
              <p className="mt-3 text-[13px] text-slate-600">
                <Link href="/category/all" className={footerLinkClass}>
                  Browse Catalog
                </Link>
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-[14px]">
                {categories.slice(0, 6).map((cat) => (
                  <li key={cat.id}>
                    <Link
                      href={`/category/${cat.slug}`}
                      className={footerLinkClass}
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Policy & Portal */}
          <div className="col-span-2 lg:col-span-1">
            <h3 className="font-sans text-[14px] font-semibold text-ink-900">
              Policies &amp; Access
            </h3>
            <ul className="mt-3 flex flex-col gap-2 text-[14px]">
              <li>
                <Link href="/help#delivery" className={footerLinkClass}>
                  Shipping &amp; Delivery
                </Link>
              </li>
              <li>
                <Link href="/help#terms" className={footerLinkClass}>
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/help#privacy" className={footerLinkClass}>
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/account/login" className={footerLinkClass}>
                  Buyer Sign In
                </Link>
              </li>
              <li>
                <Link href="/seller/login" className={footerLinkClass}>
                  Seller Login
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className={footerLinkClass}>
                  Owner Admin Login
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-line-300 pt-5 text-[13px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {settings?.footerText ||
              `© ${new Date().getFullYear()} ${siteName}. All Rights Reserved.`}
          </p>
          {settings?.supportHours ? <p>{settings.supportHours}</p> : null}
        </div>
      </div>
    </footer>
  );
}
