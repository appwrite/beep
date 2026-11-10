import type { MetricRow, MetricsRequest } from '@/analytics/api';
import type { Dimension, Property } from '@/analytics/model';
import type { ProjectScope } from '@/appwrite/client';
import { wave } from '@/usage/mock';
import { type Point, steps, sum } from '@/usage/series';

const days = (count: number) => new Date(Date.now() - count * 86_400_000).toISOString();

function property(fields: Partial<Property> & Pick<Property, 'id' | 'name' | 'type'>): Property {
  return { domain: '', enabled: true, identifyUsers: false, firstAccessedAt: days(120), ...fields };
}

const properties: Record<string, Property[]> = {
  'storefront-prod': [
    property({ id: 'storefront-web', name: 'Storefront', type: 'web', domain: 'storefront.example' }),
    property({ id: 'storefront-app', name: 'Storefront app', type: 'mobile', identifyUsers: true }),
  ],
  'marketing-site': [
    property({ id: 'marketing-web', name: 'Marketing site', type: 'web', domain: 'acme.example' }),
    property({ id: 'docs-web', name: 'Docs', type: 'web', domain: 'docs.acme.example', firstAccessedAt: null }),
  ],
  'checkout-api': [
    property({ id: 'checkout-agent', name: 'Checkout agent', type: 'agent', firstAccessedAt: days(40) }),
  ],
  'media-uploads': [
    property({ id: 'media-web', name: 'Media library', type: 'web', domain: 'media.example', enabled: false }),
  ],
};

/** Demo properties: a site and an app, a site still waiting for its first event, an agent and a disabled site. */
export function sampleProperties(projectId: string): Property[] {
  return properties[projectId] ?? [];
}

/** Visitors in a typical hour, around which the day's wave moves. */
const scales: Record<string, number> = {
  'storefront-web': 140,
  'storefront-app': 60,
  'marketing-web': 45,
  'checkout-agent': 25,
  'media-web': 8,
};

type Choices = readonly (readonly [string, number])[];

const countries: Choices = [
  ['US', 30],
  ['GB', 11],
  ['DE', 9],
  ['IN', 8],
  ['FR', 6],
  ['CA', 5],
  ['BR', 4],
  ['NL', 4],
  ['AU', 3],
  ['JP', 3],
  ['ES', 2.5],
  ['SE', 2],
  ['PL', 2],
  ['SG', 1.5],
  ['', 1],
];

const regions: Choices = [
  ['US-CA', 12],
  ['GB-ENG', 9],
  ['US-NY', 8],
  ['DE-BE', 4],
  ['IN-MH', 4],
  ['FR-IDF', 4],
  ['US-TX', 4],
  ['CA-ON', 3],
  ['NL-NH', 3],
  ['AU-NSW', 2],
  ['JP-13', 2],
];

const cities: Choices = [
  ['San Francisco', 9],
  ['London', 8],
  ['New York', 7],
  ['Berlin', 4],
  ['Bengaluru', 4],
  ['Paris', 4],
  ['Toronto', 3],
  ['Austin', 3],
  ['Amsterdam', 3],
  ['Sydney', 2],
  ['Tokyo', 2],
  ['Mumbai', 2],
];

const sitePages: Record<string, Choices> = {
  'marketing-web': [
    ['/', 34],
    ['/pricing', 14],
    ['/blog', 9],
    ['/blog/launch-week', 7],
    ['/customers', 5],
    ['/integrations', 4],
    ['/contact', 3],
    ['/careers', 3],
    ['/about', 2],
    ['/legal/privacy', 1],
  ],
  default: [
    ['/', 30],
    ['/products', 16],
    ['/products/linen-shirt', 8],
    ['/products/canvas-tote', 6],
    ['/cart', 9],
    ['/checkout', 6],
    ['/collections/summer', 5],
    ['/blog/spring-collection', 3],
    ['/account/orders', 3],
    ['/search', 3],
    ['/about', 1],
  ],
};

const screens: Choices = [
  ['Home', 30],
  ['ProductList', 18],
  ['ProductDetail', 16],
  ['Search', 9],
  ['Cart', 8],
  ['Checkout', 5],
  ['Orders', 4],
  ['Account', 3],
  ['Settings', 1],
];

const webEvents: Choices = [
  ['add_to_cart', 30],
  ['search', 22],
  ['checkout_started', 14],
  ['outbound_link', 10],
  ['signup', 9],
  ['purchase', 8],
  ['newsletter_subscribe', 5],
];

const appEvents: Choices = [
  ['app_foregrounded', 34],
  ['add_to_cart', 22],
  ['search', 16],
  ['checkout_started', 10],
  ['push_opened', 8],
  ['purchase', 6],
  ['signup', 4],
];

const agentEvents: Choices = [
  ['llm_call', 38],
  ['tool_call', 30],
  ['run_started', 12],
  ['run_completed', 11],
  ['handoff', 5],
  ['run_failed', 2],
];

const agentProps: Record<string, Choices> = {
  model: [
    ['claude-sonnet-4-5', 46],
    ['claude-haiku-4-5', 28],
    ['gpt-5-mini', 14],
    ['gemini-2.5-flash', 8],
  ],
  tool: [
    ['lookup_order', 26],
    ['search_products', 22],
    ['apply_coupon', 14],
    ['create_refund', 10],
    ['update_address', 8],
    ['send_receipt', 6],
    ['escalate_to_human', 3],
  ],
  '': [
    ['model', 50],
    ['tool', 40],
    ['plan', 10],
  ],
};

/** The values a dimension takes for a property, each with its rough share, and how much of the traffic sets it. */
function choices(property: Property, dimension: Dimension, propKey: string): { values: Choices; coverage: number } {
  const app = property.type === 'mobile';
  switch (dimension) {
    case 'country':
      return { values: countries, coverage: 1 };
    case 'region':
      return { values: regions, coverage: 0.85 };
    case 'city':
      return { values: cities, coverage: 0.6 };
    case 'browser':
      return {
        values: app
          ? []
          : [
              ['Chrome', 58],
              ['Safari', 22],
              ['Firefox', 7],
              ['Edge', 6],
              ['Samsung Internet', 3],
              ['Opera', 2],
            ],
        coverage: 1,
      };
    case 'operatingSystem':
      return {
        values: app
          ? [
              ['iOS', 56],
              ['Android', 44],
            ]
          : [
              ['Windows', 30],
              ['macOS', 26],
              ['iOS', 20],
              ['Android', 16],
              ['Linux', 6],
              ['ChromeOS', 2],
            ],
        coverage: 1,
      };
    case 'device':
      return {
        values: app
          ? [
              ['smartphone', 88],
              ['tablet', 12],
            ]
          : [
              ['desktop', 58],
              ['smartphone', 36],
              ['tablet', 5],
              ['', 1],
            ],
        coverage: 1,
      };
    case 'screenSize':
      return {
        values: [
          ['1920x1080', 24],
          ['390x844', 20],
          ['1440x900', 14],
          ['1536x864', 10],
          ['412x915', 9],
          ['2560x1440', 6],
          ['820x1180', 3],
        ],
        coverage: 1,
      };
    case 'referrerSource':
      return {
        values: [
          ['', 40],
          ['google.com', 28],
          ['github.com', 8],
          ['news.ycombinator.com', 5],
          ['linkedin.com', 4],
          ['x.com', 4],
          ['reddit.com', 3],
          ['chatgpt.com', 3],
          ['bing.com', 2],
          ['duckduckgo.com', 1],
        ],
        coverage: 1,
      };
    case 'channel':
      return {
        values: [
          ['direct', 38],
          ['search', 30],
          ['referral', 12],
          ['social', 9],
          ['ai', 5],
          ['email', 4],
          ['paid', 2],
        ],
        coverage: 1,
      };
    case 'utmSource':
      return {
        values: [
          ['newsletter', 34],
          ['google', 26],
          ['linkedin', 16],
          ['twitter', 12],
          ['producthunt', 8],
        ],
        coverage: 0.2,
      };
    case 'utmMedium':
      return {
        values: [
          ['email', 36],
          ['cpc', 30],
          ['social', 24],
          ['referral', 10],
        ],
        coverage: 0.2,
      };
    case 'utmCampaign':
      return {
        values: [
          ['black-friday', 32],
          ['weekly-digest', 26],
          ['spring-launch', 18],
          ['retargeting', 14],
          ['onboarding-drip', 10],
        ],
        coverage: 0.2,
      };
    case 'page':
    case 'entryPage':
    case 'exitPage':
      return { values: app ? screens : (sitePages[property.id] ?? sitePages.default), coverage: 1 };
    case 'hostname':
      return {
        values:
          property.domain === ''
            ? []
            : [
                [property.domain, 92],
                [`www.${property.domain}`, 8],
              ],
        coverage: 1,
      };
    case 'botName':
      return {
        values: [
          ['Googlebot', 34],
          ['GPTBot', 22],
          ['ClaudeBot', 16],
          ['Bingbot', 14],
          ['PerplexityBot', 8],
          ['UptimeRobot', 6],
        ],
        coverage: 0.06,
      };
    case 'botCategory':
      return {
        values: [
          ['search', 48],
          ['ai', 46],
          ['monitoring', 6],
        ],
        coverage: 0.06,
      };
    case 'userId':
      return {
        values: property.identifyUsers
          ? [
              ['6731f0a2c4e81', 6],
              ['6731f0a2c4e82', 5],
              ['6731f0a2c4e83', 4],
              ['6731f0a2c4e84', 4],
              ['6731f0a2c4e85', 3],
              ['6731f0a2c4e86', 2],
            ]
          : [],
        coverage: 0.05,
      };
    case 'eventName':
      return {
        values: property.type === 'agent' ? agentEvents : app ? appEvents : webEvents,
        coverage: 1,
      };
    case 'props':
      return { values: property.type === 'agent' ? (agentProps[propKey] ?? []) : [], coverage: 1 };
  }
}

const hour = steps['1h'];

function seedOf(text: string): number {
  return [...text].reduce((total, letter) => total + letter.charCodeAt(0), 0);
}

/** A repeatable fraction between 0 and 1. */
function jitter(index: number, seed: number): number {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43_758.5453;
  return value - Math.floor(value);
}

/**
 * Raw visitors in each hour that overlaps the window, cut down to the part of the hour inside it. The wave
 * repeats daily, so a swell over about a week keeps one period from matching the one before it.
 */
function hours(seed: number, scale: number, from: number, to: number): Point[] {
  return wave(seed, Math.floor(from / hour) * hour, to, hour, scale)
    .filter((point) => point.time < to)
    .map((point) => ({
      time: point.time,
      value:
        (point.value *
          (1 + 0.15 * Math.sin(point.time / (27 * hour) + seed)) *
          (Math.min(point.time + hour, to) - Math.max(point.time, from))) /
        hour,
    }));
}

type Counts = Pick<MetricRow, 'visitors' | 'sessions' | 'events' | 'pageviews' | 'users'>;

/** Counts for some raw visitors. Unique visitors overlap across buckets, so longer stretches count fewer of them. */
function counts(property: Property, seed: number, raw: number, overlap: number): Counts {
  const sessions = Math.round(raw * 1.15);
  const agent = property.type === 'agent';
  const perVisit = (property.type === 'mobile' ? 3.1 : 1.5) + (seed % 7) / 10;
  const pageviews = agent ? 0 : Math.round(sessions * perVisit);
  return {
    visitors: Math.round(raw * overlap),
    sessions,
    pageviews,
    events: agent ? Math.round(sessions * 6.5) : Math.round(pageviews * 1.8),
    users: property.identifyUsers ? Math.round(raw * overlap * 0.35) : 0,
  };
}

const blank: Omit<MetricRow, keyof Counts> = {
  value: null,
  date: null,
  visits: null,
  bounceRate: null,
  visitDuration: null,
  viewsPerVisit: null,
  scrollDepth: null,
  engagementTime: null,
};

function aggregate(property: Property, seed: number, from: number, to: number): MetricRow {
  const raw = hours(seed, scales[property.id] ?? 20, from, to);
  const totals = counts(property, seed, sum(raw), raw.length > 1 ? 0.8 : 1);
  // The averages drift a little from one window to the next, so the comparison has something to show.
  const drift = Math.sin(from / 86_400_000 + seed);
  const visitDuration = 60 + ((seed * 7) % 150) + 15 * drift;
  return {
    ...blank,
    ...totals,
    visits: totals.sessions,
    bounceRate: Math.round((35 + (seed % 30) + 5 * drift) * 100) / 100,
    visitDuration: Math.round(visitDuration * 100) / 100,
    viewsPerVisit: totals.sessions === 0 ? 0 : Math.round(((totals.pageviews ?? 0) / totals.sessions) * 100) / 100,
    scrollDepth: 55 + (seed % 30),
    engagementTime: Math.round(visitDuration * 0.68),
  };
}

function timeSeries(property: Property, seed: number, from: number, to: number, step: number): MetricRow[] {
  const buckets = new Map<number, number>();
  for (const point of hours(seed, scales[property.id] ?? 20, from, to)) {
    const bucket = Math.floor(point.time / step) * step;
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + point.value);
  }
  return [...buckets]
    .map(([time, raw]) => ({
      ...blank,
      ...counts(property, seed, raw, step > hour ? 0.9 : 1),
      date: new Date(time).toISOString(),
    }))
    .filter((row) => row.visitors > 0);
}

function breakdown(
  property: Property,
  seed: number,
  from: number,
  to: number,
  dimension: Dimension,
  propKey: string,
  limit: number,
): MetricRow[] {
  const total = aggregate(property, seed, from, to);
  const { values, coverage } = choices(property, dimension, propKey);
  // Each property and dimension leans its own way, so entry and exit pages don't rank alike.
  const lean = seed + seedOf(dimension + propKey);
  const weights = values.map(([value, weight], index) => [value, weight * (0.75 + 0.5 * jitter(index, lean))] as const);
  const whole = weights.reduce((running, [, weight]) => running + weight, 0);
  const custom = Math.max(0, total.events - (total.pageviews ?? 0));
  const rows = weights.map(([value, weight]) => {
    const share = (weight / whole) * coverage;
    return dimension === 'eventName'
      ? {
          ...blank,
          value,
          visitors: Math.round(total.visitors * Math.min(0.9, share * 1.6)),
          sessions: Math.round((total.visits ?? 0) * Math.min(0.9, share * 1.7)),
          events: Math.round(custom * share),
          pageviews: null,
          users: null,
        }
      : {
          ...blank,
          value,
          visitors: Math.round(total.visitors * share),
          sessions: Math.round((total.visits ?? 0) * share),
          events: Math.round(total.events * share),
          pageviews: null,
          users: null,
        };
  });
  const rank = dimension === 'eventName' ? 'events' : 'visitors';
  return rows
    .filter((row) => row[rank] > 0)
    .sort((first, second) => second[rank] - first[rank])
    .slice(0, limit);
}

/**
 * Answers a metrics request the way the API would, so demo mode runs the same windows, filling and comparisons.
 * A property still waiting for its first event has nothing to show.
 */
export function sampleMetrics(project: ProjectScope, propertyId: string, request: MetricsRequest): MetricRow[] {
  const property = sampleProperties(project.id).find((candidate) => candidate.id === propertyId);
  const from = new Date(request.startAt).getTime();
  const to = new Date(request.endAt).getTime();
  const seed = seedOf(project.id + propertyId);
  if (property === undefined || property.firstAccessedAt === null) {
    return request.interval === undefined && request.dimensions === undefined
      ? [{ ...blank, visitors: 0, sessions: 0, events: 0, pageviews: 0, users: 0 }]
      : [];
  }
  if (request.interval !== undefined) {
    return timeSeries(property, seed, from, to, steps[request.interval]);
  }
  if (request.dimensions !== undefined) {
    return breakdown(property, seed, from, to, request.dimensions[0], request.propKey ?? '', request.limit ?? 100);
  }
  return [aggregate(property, seed, from, to)];
}
