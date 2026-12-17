import { SITE_CONFIG } from "./config";
import type { StockStatus } from "./types";

export function formatTk(amount: number, currencySymbol?: string): string {
  const safe = Math.max(0, Math.round(amount));
  const symbol = currencySymbol || SITE_CONFIG.currencyLabel;
  return `${symbol} ${safe.toLocaleString("en-US")}`;
}

export function getStockLabel(status: StockStatus): string {
  switch (status) {
    case "in_stock":
      return "In stock";
    case "few_left":
      return "Few left";
    case "out_of_stock":
      return "Out of stock";
  }
}

export function buildWhatsAppUrl(
  whatsappTarget: string | undefined,
  message?: string
): string | null {
  if (!whatsappTarget) return null;
  const trimmed = whatsappTarget.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    if (!message) return trimmed;
    const sep = trimmed.includes("?") ? "&" : "?";
    return `${trimmed}${sep}text=${encodeURIComponent(message)}`;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  return message
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${digits}`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatPaymentMethod(method?: string): string {
  switch (method) {
    case "bkash":
      return "bKash";
    case "nagad":
      return "Nagad";
    case "cash_on_delivery":
      return "Cash on Delivery";
    default:
      return "Cash on Delivery";
  }
}
