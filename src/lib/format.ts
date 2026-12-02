import type { DateFormatOption, LanguageOption } from "@shared/types";

const EN_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const BN_MONTHS_SHORT = [
  "জানু",
  "ফেব্রু",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টে",
  "অক্টো",
  "নভে",
  "ডিসে",
];

export const EN_MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const BN_MONTHS_FULL = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

export function getMonthLabel(
  month: number,
  lang: LanguageOption,
  short = false
): string {
  const idx = Math.max(0, Math.min(11, month - 1));
  if (lang === "bn") {
    return short ? BN_MONTHS_SHORT[idx] : BN_MONTHS_FULL[idx];
  }
  return short ? EN_MONTHS_SHORT[idx] : EN_MONTHS_FULL[idx];
}

export function formatCurrency(
  value: number,
  currencySymbol = "৳",
  options?: { decimals?: number }
): string {
  const num = Number.isFinite(value) ? value : 0;
  const decimals =
    options?.decimals !== undefined
      ? options.decimals
      : Math.abs(num - Math.round(num)) > 0.005
        ? 2
        : 0;
  const absFormatted = new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(num));

  return num < 0
    ? `-${currencySymbol}${absFormatted}`
    : `${currencySymbol}${absFormatted}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-BD").format(
    Number.isFinite(value) ? value : 0
  );
}

export function formatDisplayDate(
  dateStr: string,
  dateFormat: DateFormatOption = "DD/MM/YYYY",
  lang: LanguageOption = "en"
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-");
  const monthIdx = Number(m) - 1;
  if (dateFormat === "YYYY-MM-DD") {
    return dateStr;
  }
  if (dateFormat === "MMM DD, YYYY") {
    const mon =
      lang === "bn"
        ? BN_MONTHS_SHORT[monthIdx] ?? m
        : EN_MONTHS_SHORT[monthIdx] ?? m;
    return `${mon} ${d}, ${y}`;
  }
  return `${d}/${m}/${y}`;
}

export function formatShortAxisDate(
  dateStr: string,
  lang: LanguageOption = "en"
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [, m, d] = dateStr.split("-");
  const mon =
    lang === "bn"
      ? BN_MONTHS_SHORT[Number(m) - 1] ?? m
      : EN_MONTHS_SHORT[Number(m) - 1] ?? m;
  return `${Number(d)} ${mon}`;
}

export function getTodayDhakaClient(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getDhakaYearMonthClient(): { year: number; month: number } {
  const [y, m] = getTodayDhakaClient().split("-").map(Number);
  return { year: y, month: m };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 10 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}
