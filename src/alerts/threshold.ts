import type { Comparator } from '@/alerts/model';
import type { Point } from '@/usage/series';

/** A round step for − and +, a tenth to a twentieth of the value: 5 GB around 65 GB, 1K around 12K. */
export function stepFor(value: number): number {
  if (value <= 0) {
    return 1;
  }
  const power = 10 ** Math.floor(Math.log10(value));
  const lead = value / power;
  return Math.max(1, power * (lead < 2 ? 0.1 : lead < 5 ? 0.25 : 0.5));
}

/** The nearest whole step at the value's size, at least one step. */
export function snap(value: number): number {
  const step = stepFor(value);
  return Math.max(step, Math.round(value / step) * step);
}

/** One step up, or down by the step just under the value, so 100 GB goes down to 95 GB and back up to 100 GB. */
export function nudge(value: number, by: 1 | -1): number {
  return snap(value + by * stepFor(by > 0 ? value : value * 0.999));
}

/**
 * Where the editor starts: a tenth past the last week's furthest reading in the direction the monitor fires, so it
 * would have stayed quiet all week. A threshold that already stayed quiet, or one without readings, stays where it is.
 */
export function suggest(points: Point[], comparator: Comparator, current: number): number {
  if (points.length === 0) {
    return current;
  }
  const values = points.map((point) => point.value);
  if (values.every((value) => clears(value, comparator, current))) {
    return current;
  }
  if (comparator.startsWith('less')) {
    const low = Math.min(...values) * 0.9;
    const step = stepFor(low);
    return Math.max(0, Math.floor(low / step) * step);
  }
  const high = Math.max(...values) * 1.1;
  const step = stepFor(high);
  return Math.ceil(high / step) * step;
}

/** Whether a reading is clear of the threshold, so an alert at that reading resolves. */
export function clears(reading: number, comparator: Comparator, threshold: number): boolean {
  switch (comparator) {
    case 'greaterThan':
      return reading <= threshold;
    case 'greaterThanEqual':
      return reading < threshold;
    case 'lessThan':
      return reading >= threshold;
    case 'lessThanEqual':
      return reading > threshold;
  }
}
