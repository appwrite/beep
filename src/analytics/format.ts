import { countries } from '@/analytics/countries';
import type { BreakdownTab, Dimension, FigureUnit, Property, PropertyType } from '@/analytics/model';

/** `45s`, `2m 31s`, `1h 4m`: past an hour the seconds stop mattering. */
export function duration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours > 0) {
    return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
  }
  return `${rest}s`;
}

/** The API's percentages run from 0 to 100. Small ones keep a decimal so they don't all round alike. */
export function percent(value: number): string {
  return Math.abs(value) < 10 ? `${value.toFixed(1).replace(/\.0$/, '')}%` : `${Math.round(value)}%`;
}

export function ratio(value: number): string {
  return value.toFixed(2);
}

export function formatFigure(unit: FigureUnit, value: number): string {
  switch (unit) {
    case 'percent':
      return percent(value);
    case 'duration':
      return duration(value);
    case 'ratio':
      return ratio(value);
  }
}

const channels: Record<string, string> = { ai: 'AI' };

const devices: Record<string, string> = { smartphone: 'Phone' };

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Regional indicator letters, which platforms draw as the country's flag. */
function flag(code: string): string {
  return String.fromCodePoint(...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

/**
 * How a breakdown value reads. An empty value means the API couldn't tell: for sources that's traffic with no
 * referrer, which the console calls direct, and for UTM tags it's a link that didn't carry one.
 */
export function valueLabel(dimension: Dimension, value: string): string {
  if (value === '') {
    if (dimension === 'channel' || dimension === 'referrerSource') {
      return 'Direct';
    }
    return dimension.startsWith('utm') ? 'None' : 'Unknown';
  }
  switch (dimension) {
    case 'channel':
      return channels[value] ?? capitalize(value);
    case 'device':
      return devices[value] ?? capitalize(value);
    case 'country': {
      const name = countries[value];
      return name === undefined ? value : `${flag(value)} ${name}`;
    }
    default:
      return value;
  }
}

const typeLabels: Record<PropertyType, string> = { web: 'Web', mobile: 'App', agent: 'Agent' };

/** The domain a property tracks, or what kind it is when it has no site. */
export function host(property: Property): string {
  return property.domain === '' ? typeLabels[property.type] : property.domain;
}

/** `Web · storefront.example`, or just `App` for a property with no site. */
export function describeProperty(property: Property): string {
  return property.domain === '' ? typeLabels[property.type] : `${typeLabels[property.type]} · ${property.domain}`;
}

const headings: Record<Exclude<Dimension, 'props'>, string> = {
  country: 'Country',
  region: 'Region',
  city: 'City',
  browser: 'Browser',
  operatingSystem: 'System',
  device: 'Device',
  screenSize: 'Screen size',
  referrerSource: 'Referrer',
  channel: 'Channel',
  utmSource: 'Source',
  utmMedium: 'Medium',
  utmCampaign: 'Campaign',
  page: 'Page',
  hostname: 'Hostname',
  entryPage: 'Entry page',
  exitPage: 'Exit page',
  botName: 'Bot',
  botCategory: 'Category',
  userId: 'User',
  eventName: 'Event',
};

/** What one value of a tab is called, over its column. An app's pages are screens, as `metricLabel` words them. */
export function columnHeading(tab: BreakdownTab, type: PropertyType): string {
  if (tab.dimension === 'props') {
    return capitalize(tab.propKey ?? 'Value');
  }
  const heading = headings[tab.dimension];
  return type === 'mobile' ? heading.replace(/^Page$/, 'Screen').replace(/ page$/, ' screen') : heading;
}
