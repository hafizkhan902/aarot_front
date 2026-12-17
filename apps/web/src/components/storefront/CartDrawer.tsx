"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Package, Trash2 } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { getCartSubtotal, useCartStore } from "@/stores/cartStore";
import { useSiteSettingsStore } from "@/stores/siteSettingsStore";
import { formatTk } from "@/lib/format";

export function CartDrawer() {
  const router = useRouter();
  const { items, serverSummary, drawerOpen, closeDrawer, updateQuantity, removeItem } =
    useCartStore();
  const settings = useSiteSettingsStore((s) => s.settings);

  const subtotal = serverSummary?.subtotal ?? getCartSubtotal(items);
  const currencySymbol = settings?.currencySymbol || "Tk";
  const shippingFee = settings?.defaultShippingFee;

  return (
    <Drawer
      open={drawerOpen}
      onClose={closeDrawer}
      title={`Cart (${items.reduce((s, i) => s + i.quantity, 0)})`}
      footer={
        items.length > 0 ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-[15px]">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-price text-[20px] text-ink-900">
                {formatTk(subtotal, currencySymbol)}
              </span>
            </div>
            {serverSummary && serverSummary.totalSavings > 0 ? (
              <div className="flex items-center justify-between text-[13px] font-semibold text-green-600">
                <span>Bulk tier savings</span>
                <span>−{formatTk(serverSummary.totalSavings, currencySymbol)}</span>
              </div>
            ) : null}
            {typeof shippingFee === "number" ? (
              <p className="text-[13px] text-slate-600">
                Standard shipping: {formatTk(shippingFee, currencySymbol)}
              </p>
            ) : null}
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                closeDrawer();
                router.push("/checkout");
              }}
            >
              Proceed to Checkout
            </Button>
            <Link
              href="/cart"
              onClick={closeDrawer}
              className="block py-1.5 text-center text-[14px] font-semibold text-green-600 hover:underline"
            >
              View full cart page
            </Link>
          </div>
        ) : null
      }
    >
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-[18px] font-extrabold font-display text-ink-900">
            Your cart is empty
          </p>
          <p className="mt-2 text-[14px] text-slate-600">
            Browse categories or search for wholesale items to add them here.
          </p>
          <Button
            variant="secondary"
            className="mt-5"
            onClick={() => {
              closeDrawer();
              router.push("/");
            }}
          >
            Browse Catalog
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-line-300">
          {items.map((item) => (
            <li
              key={`${item.productId}-${item.variantId ?? "default"}`}
              className="flex items-start gap-3 py-3 first:pt-0"
            >
              <Link
                href={`/product/${item.slug}`}
                onClick={closeDrawer}
                className="relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-[8px] border border-line-300 bg-porcelain-100"
              >
                {item.image ? (
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="68px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-600">
                    <Package className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/product/${item.slug}`}
                    onClick={closeDrawer}
                    className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink-900 hover:text-green-600"
                  >
                    {item.name}
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeItem(item.productId, item.variantId)}
                    aria-label={`Remove ${item.name}`}
                    className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-slate-600 hover:bg-porcelain-100 hover:text-brick-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {item.variantLabel ? (
                  <p className="text-[12px] leading-tight text-slate-600">
                    {item.variantLabel}
                  </p>
                ) : null}
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <QuantityStepper
                    size="sm"
                    value={item.quantity}
                    min={item.minOrderQty}
                    max={item.stockQuantity ?? 9999}
                    step={item.orderIncrement ?? 1}
                    onChange={(next) =>
                      updateQuantity(item.productId, item.variantId, next)
                    }
                    label={`Quantity for ${item.name}`}
                  />
                  <span className="font-price text-[15px] text-ink-900">
                    {formatTk(item.unitPriceTk * item.quantity, currencySymbol)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
