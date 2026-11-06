import type { Point } from '@/usage/series';

/** A repeatable wave with some noise, so demo charts look alike between runs: a day's cycle, or a week's in daily points. */
export function wave(seed: number, from: number, to: number, step: number, scale: number): Point[] {
  const points: Point[] = [];
  for (let time = Math.floor(from / step) * step, index = 0; time <= to; time += step, index++) {
    const period = step >= 86_400_000 ? 7 : 24;
    const daily = 0.55 + 0.45 * Math.sin(((index + seed * 3) / period) * 2 * Math.PI);
    const noise = 0.75 + 0.25 * Math.abs(Math.sin(index * 12.9898 + seed * 78.233));
    points.push({ time, value: Math.round(scale * daily * noise) });
  }
  return points;
}

/** A level that climbs slowly, for gauges such as storage. */
export function climb(seed: number, from: number, to: number, step: number, scale: number): Point[] {
  const points: Point[] = [];
  const total = Math.max(1, (to - from) / step);
  for (let time = Math.floor(from / step) * step, index = 0; time <= to; time += step, index++) {
    points.push({ time, value: Math.round(scale * (0.8 + (0.2 * index) / total + 0.002 * Math.sin(index + seed))) });
  }
  return points;
}
