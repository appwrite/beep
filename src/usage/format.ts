/** Decimal bytes, as the console shows usage. */
export function bytes(value: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let amount = value;
  let index = 0;
  while (Math.abs(amount) >= 1000 && index < units.length - 1) {
    amount /= 1000;
    index++;
  }
  return `${trim(amount)} ${units[index]}`;
}

export function trim(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(Math.abs(value) >= 100 ? 0 : 1).replace(/\.0$/, '');
}

/** `124.3K`, `2.6M`; Hermes has no compact notation in Intl. */
export function compact(value: number): string {
  const steps: [number, string][] = [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, suffix] of steps) {
    if (Math.abs(value) >= size) {
      return `${trim(value / size)}${suffix}`;
    }
  }
  return trim(value);
}

export type Unit = 'bytes' | 'count' | 'gbHours';

export function formatUnit(unit: Unit, value: number): string {
  switch (unit) {
    case 'bytes':
      return bytes(value);
    case 'gbHours':
      return `${trim(value / 3_600_000)} GB-h`;
    default:
      return compact(value);
  }
}

const money = new Intl.NumberFormat('en', { style: 'currency', currency: 'USD' });

export function dollars(value: number): string {
  return money.format(value);
}

/** `+12%` or `−4%`, in words for VoiceOver through `describeChange`. */
export function formatChange(change: number): string {
  const percent = Math.round(change * 100);
  return `${percent >= 0 ? '+' : '−'}${Math.abs(percent)}%`;
}

export function describeChange(change: number): string {
  const percent = Math.abs(Math.round(change * 100));
  return percent === 0 ? 'unchanged' : `${change > 0 ? 'up' : 'down'} ${percent} percent`;
}
