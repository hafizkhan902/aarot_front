import React, { Suspense } from "react";
import type { Metadata } from "next";
import { SearchResultsClient } from "@/components/storefront/SearchResultsClient";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = {
  title: "Search Catalog",
  description: "Search live wholesale products across Khaddo, Bostro, and Basosthan.",
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5 lg:px-6">
          <ProductGridSkeleton count={8} />
        </div>
      }
    >
      <SearchResultsClient />
    </Suspense>
  );
}
