import { findCategory } from "@/lib/categories";
import { formatDistanceToNowStrict, format } from "date-fns";

export function timeAgo(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return "just now";
  return `${formatDistanceToNowStrict(date)} ago`;
}

export function formatDate(value: string | null | undefined, pattern = "d MMM yyyy"): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : format(date, pattern);
}

export function formatDateTime(value: string | null | undefined): string {
  return formatDate(value, "EEE d MMM, h:mm a");
}

export function credits(n: number | null | undefined): string {
  const value = Number(n ?? 0);
  return `${value} ${value === 1 ? "credit" : "credits"}`;
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "G";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/**
 * "Other: Gardening" -> "Gardening"; earlier category names show as the
 * category they became ("Repairs & Maintenance" -> "Repairs").
 */
export function categoryLabel(category: string | null | undefined): string {
  if (!category) return "";
  if (category.startsWith("Other:")) return category.slice(6).trim() || "Other";
  return findCategory(category)?.label ?? category;
}

export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] || "A neighbour";
}

export function ratingLabel(rating: number | null | undefined, count?: number | null): string {
  const r = Number(rating ?? 0);
  if (!r || count === 0) return "New";
  return r.toFixed(1);
}
