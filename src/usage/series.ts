export type Point = { time: number; value: number };

/** Each point summed with the `count - 1` before it, from the first point that has that many behind it. */
export function roll(points: Point[], count: number): Point[] {
  const rolled: Point[] = [];
  let total = 0;
  points.forEach((point, index) => {
    total += point.value;
    if (index >= count) {
      total -= points[index - count].value;
    }
    if (index >= count - 1) {
      rolled.push({ time: point.time, value: total });
    }
  });
  return rolled;
}

export type RangeId = '24h' | '7d' | '30d';

export type Interval = '1h' | '1d';

const hour = 3_600_000;
const day = 24 * hour;

/**
 * The ranges a chart offers. Usage history stops at 30 days on Free, Pro and Scale, so the 30-day range has
 * no earlier period to compare against.
 */
export const ranges: Record<RangeId, { label: string; span: number; interval: Interval; comparable: boolean }> = {
  '24h': { label: '24h', span: day, interval: '1h', comparable: true },
  '7d': { label: '7d', span: 7 * day, interval: '1h', comparable: true },
  '30d': { label: '30d', span: 30 * day, interval: '1d', comparable: false },
};

export const rangeIds = Object.keys(ranges) as RangeId[];

export const steps: Record<Interval, number> = { '1h': hour, '1d': day };

/**
 * How far back Free, Pro and Scale serve usage. The API measures from its own clock, so a request keeps an hour
 * clear of the edge.
 */
const retention = 30 * day - hour;

/** The first whole bucket the API will still serve. */
export function earliest(now: number, interval: Interval): number {
  const step = steps[interval];
  return Math.ceil((now - retention) / step) * step;
}

/**
 * The buckets from the one holding `from` up to `to`, which is left out. The API leaves empty buckets out: a
 * counter's are zero, and a gauge keeps its last reading.
 */
export function fill(points: Point[], from: number, to: number, interval: Interval, gauge: boolean): Point[] {
  const step = steps[interval];
  const values = new Map<number, number>();
  for (const point of points) {
    const bucket = Math.floor(point.time / step) * step;
    values.set(bucket, gauge ? point.value : (values.get(bucket) ?? 0) + point.value);
  }
  const first = Math.floor(from / step) * step;
  // A gauge starts at its first reading: before that there's no level to show or compare against.
  let previous: number | undefined = gauge ? undefined : 0;
  const filled: Point[] = [];
  for (let time = first; time < to; time += step) {
    const value = values.get(time) ?? (gauge ? previous : 0);
    if (value === undefined) {
      continue;
    }
    previous = value;
    filled.push({ time, value });
  }
  return filled;
}

export function sum(points: Point[]): number {
  return points.reduce((total, point) => total + point.value, 0);
}

/** A counter's headline is its total for the range; a gauge's is where it stands now. */
export function headline(points: Point[], gauge: boolean): number {
  return gauge ? (points[points.length - 1]?.value ?? 0) : sum(points);
}

/** The change as a fraction. Null when there's nothing to compare with, so a jump from zero isn't an infinite percent. */
export function change(previous: number, current: number): number | null {
  return previous === 0 ? null : (current - previous) / previous;
}
