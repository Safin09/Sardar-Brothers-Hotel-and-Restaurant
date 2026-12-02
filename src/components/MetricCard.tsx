import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type MetricTone =
  | "emerald"
  | "blue"
  | "amber"
  | "rose"
  | "indigo"
  | "slate";

const toneStyles: Record<
  MetricTone,
  { iconBg: string; iconText: string; accentBorder: string; cardBg: string }
> = {
  emerald: {
    iconBg: "bg-emerald-500/15 dark:bg-emerald-500/20",
    iconText: "text-emerald-700 dark:text-emerald-300",
    accentBorder: "border-t-emerald-500",
    cardBg: "",
  },
  blue: {
    iconBg: "bg-sky-500/15 dark:bg-sky-500/20",
    iconText: "text-sky-700 dark:text-sky-300",
    accentBorder: "border-t-sky-500",
    cardBg: "",
  },
  amber: {
    iconBg: "bg-amber-500/15 dark:bg-amber-500/20",
    iconText: "text-amber-700 dark:text-amber-300",
    accentBorder: "border-t-amber-500",
    cardBg: "",
  },
  rose: {
    iconBg: "bg-rose-500/15 dark:bg-rose-500/20",
    iconText: "text-rose-700 dark:text-rose-300",
    accentBorder: "border-t-rose-500",
    cardBg: "",
  },
  indigo: {
    iconBg: "bg-indigo-500/15 dark:bg-indigo-500/20",
    iconText: "text-indigo-700 dark:text-indigo-300",
    accentBorder: "border-t-indigo-500",
    cardBg: "",
  },
  slate: {
    iconBg: "bg-slate-500/15 dark:bg-slate-500/20",
    iconText: "text-slate-700 dark:text-slate-300",
    accentBorder: "border-t-slate-400",
    cardBg: "",
  },
};

interface MetricCardProps {
  title: string;
  value: string;
  subtext?: string;
  statusIndicator?: React.ReactNode;
  icon: LucideIcon;
  tone?: MetricTone;
  valueClassName?: string;
  className?: string;
}

export function MetricCard({
  title,
  value,
  subtext,
  statusIndicator,
  icon: Icon,
  tone = "emerald",
  valueClassName,
  className,
}: MetricCardProps) {
  const styles = toneStyles[tone];
  return (
    <Card
      className={cn(
        "border-t-[3px] shadow-sm print-break-avoid",
        styles.accentBorder,
        styles.cardBg,
        className
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-sm font-medium text-muted-foreground leading-snug">
              {title}
            </p>
            <p
              className={cn(
                "text-2xl sm:text-3xl font-bold tracking-tight tabular-nums leading-tight",
                valueClassName
              )}
            >
              {value}
            </p>
            {statusIndicator}
            {subtext && (
              <p className="text-xs sm:text-sm text-muted-foreground leading-snug">
                {subtext}
              </p>
            )}
          </div>
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
              styles.iconBg,
              styles.iconText
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
