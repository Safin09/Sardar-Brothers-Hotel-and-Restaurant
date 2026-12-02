import type { DashboardPreset } from "../../shared/types.js";

const DHAKA_TZ = "Asia/Dhaka";

/**
 * Returns the current date string (YYYY-MM-DD) in Asia/Dhaka timezone.
 */
export function getTodayDhaka(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

export function getCurrentDhakaYearMonth(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = getTodayDhaka(now).split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function addDays(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getMonthBounds(year: number, month: number): {
  from: string;
  to: string;
  daysInMonth: number;
} {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  const ddEnd = String(daysInMonth).padStart(2, "0");
  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${ddEnd}`,
    daysInMonth,
  };
}

export function getYearBounds(year: number): { from: string; to: string } {
  return {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  };
}

export function enumerateDates(from: string, to: string, maxDays = 400): string[] {
  const result: string[] = [];
  if (!isValidDateString(from) || !isValidDateString(to) || from > to) {
    return result;
  }
  let current = from;
  while (current <= to && result.length < maxDays) {
    result.push(current);
    current = addDays(current, 1);
  }
  return result;
}

export function resolveDashboardRange(
  preset: DashboardPreset,
  customFrom?: string,
  customTo?: string,
  now: Date = new Date()
): { from: string; to: string; today: string; month: number; year: number } {
  const today = getTodayDhaka(now);
  const { year: curYear, month: curMonth } = getCurrentDhakaYearMonth(now);

  switch (preset) {
    case "today":
      return { from: today, to: today, today, month: curMonth, year: curYear };
    case "yesterday": {
      const yest = addDays(today, -1);
      const [y, m] = yest.split("-").map(Number);
      return { from: yest, to: yest, today, month: m, year: y };
    }
    case "this_week": {
      // Business week in Bangladesh starts Saturday (getUTCDay() === 6)
      const [y, m, d] = today.split("-").map(Number);
      const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const daysSinceSaturday = (dayOfWeek + 1) % 7;
      const from = addDays(today, -daysSinceSaturday);
      return { from, to: today, today, month: curMonth, year: curYear };
    }
    case "last_7_days": {
      const from = addDays(today, -6);
      return { from, to: today, today, month: curMonth, year: curYear };
    }
    case "this_month": {
      const bounds = getMonthBounds(curYear, curMonth);
      return {
        from: bounds.from,
        to: bounds.to,
        today,
        month: curMonth,
        year: curYear,
      };
    }
    case "last_month": {
      const prevMonth = curMonth === 1 ? 12 : curMonth - 1;
      const prevYear = curMonth === 1 ? curYear - 1 : curYear;
      const bounds = getMonthBounds(prevYear, prevMonth);
      return {
        from: bounds.from,
        to: bounds.to,
        today,
        month: prevMonth,
        year: prevYear,
      };
    }
    case "this_year": {
      const bounds = getYearBounds(curYear);
      return {
        from: bounds.from,
        to: bounds.to,
        today,
        month: curMonth,
        year: curYear,
      };
    }
    case "custom": {
      const validFrom =
        customFrom && isValidDateString(customFrom) ? customFrom : today;
      const validTo =
        customTo && isValidDateString(customTo) ? customTo : validFrom;
      const from = validFrom <= validTo ? validFrom : validTo;
      const to = validFrom <= validTo ? validTo : validFrom;
      const [y, m] = to.split("-").map(Number);
      return { from, to, today, month: m, year: y };
    }
    default:
      return { from: today, to: today, today, month: curMonth, year: curYear };
  }
}
