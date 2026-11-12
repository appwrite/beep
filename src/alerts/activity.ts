import type { Alert } from '@/alerts/model';
import { severityOf } from '@/alerts/severity';

/** How many days the activity chart covers, today included. */
export const span = 14;

/** One day of the chart: alerts that started firing that day, and how many of them were critical. */
export type Day = { time: number; fired: number; critical: number };

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Midnight, local time, on the chart's first day. */
export function firstDay(now: Date = new Date()): Date {
  const today = startOfDay(now);
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - (span - 1));
}

/** Alerts counted by the local day they started firing, oldest day first, every day present even when nothing fired. */
export function days(alerts: Alert[], now: Date = new Date()): Day[] {
  const first = firstDay(now);
  const result: Day[] = Array.from({ length: span }, (_, index) => ({
    time: new Date(first.getFullYear(), first.getMonth(), first.getDate() + index).getTime(),
    fired: 0,
    critical: 0,
  }));
  for (const alert of alerts) {
    const started = startOfDay(new Date(alert.$createdAt)).getTime();
    const day = result.find((entry) => entry.time === started);
    if (day !== undefined) {
      day.fired++;
      if (severityOf(alert) === 'critical') {
        day.critical++;
      }
    }
  }
  return result;
}
