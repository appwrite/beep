export type PropertyType = 'web' | 'mobile' | 'agent';

/** An analytics property: one site, app or agent sending events to the project. */
export type Property = {
  id: string;
  name: string;
  /** Empty for apps and agents, which have no site. */
  domain: string;
  type: PropertyType;
  enabled: boolean;
  identifyUsers: boolean;
  /** Null until the first event arrives. */
  firstAccessedAt: string | null;
};

export type PropertyState = 'disabled' | 'waiting' | 'live';

/** A disabled property drops what it receives, so that wins over whether anything has arrived yet. */
export function propertyState(property: Property): PropertyState {
  if (!property.enabled) {
    return 'disabled';
  }
  return property.firstAccessedAt === null ? 'waiting' : 'live';
}

/** The charted metrics. The time series calls visits `sessions`; the aggregate row has its own `visits`. */
export const seriesMetrics = [
  { id: 'visitors', label: 'Visitors', series: 'visitors', aggregate: 'visitors' },
  { id: 'visits', label: 'Visits', series: 'sessions', aggregate: 'visits' },
  { id: 'pageviews', label: 'Pageviews', series: 'pageviews', aggregate: 'pageviews' },
  { id: 'events', label: 'Events', series: 'events', aggregate: 'events' },
] as const satisfies readonly {
  id: string;
  label: string;
  series: 'visitors' | 'sessions' | 'pageviews' | 'events';
  aggregate: 'visitors' | 'visits' | 'pageviews' | 'events';
}[];

export type SeriesMetric = (typeof seriesMetrics)[number];

export type SeriesMetricId = SeriesMetric['id'];

export function seriesMetric(id: SeriesMetricId): SeriesMetric {
  return seriesMetrics.find((metric) => metric.id === id) ?? seriesMetrics[0];
}

export type FigureUnit = 'percent' | 'duration' | 'ratio';

/** Averages over a whole range, which only the aggregate row carries, so they have no chart. Each id is its row field. */
export const engagementMetrics = [
  { id: 'bounceRate', label: 'Bounce rate', unit: 'percent' },
  { id: 'visitDuration', label: 'Visit duration', unit: 'duration' },
  { id: 'viewsPerVisit', label: 'Views per visit', unit: 'ratio' },
  { id: 'engagementTime', label: 'Engagement time', unit: 'duration' },
] as const satisfies readonly {
  id: string;
  label: string;
  unit: FigureUnit;
}[];

export type EngagementMetric = (typeof engagementMetrics)[number];

export type EngagementMetricId = EngagementMetric['id'];

export function engagementMetric(id: EngagementMetricId): EngagementMetric {
  return engagementMetrics.find((metric) => metric.id === id) ?? engagementMetrics[0];
}

export type AggregateMetricId = SeriesMetricId | EngagementMetricId;

/** An app counts screens rather than pages, as the console words it. */
export function metricLabel(metric: SeriesMetric | EngagementMetric, type: PropertyType): string {
  return metric.id === 'pageviews' && type === 'mobile' ? 'Screen views' : metric.label;
}

/** What the console shows for each kind of property: apps have no bounces, and agents have no visitors or views. */
export const propertyMetrics: Record<
  PropertyType,
  { series: readonly SeriesMetricId[]; engagement: readonly EngagementMetricId[] }
> = {
  web: {
    series: ['visitors', 'visits', 'pageviews', 'events'],
    engagement: ['bounceRate', 'visitDuration', 'viewsPerVisit', 'engagementTime'],
  },
  mobile: {
    series: ['visitors', 'visits', 'pageviews', 'events'],
    engagement: ['visitDuration', 'viewsPerVisit', 'engagementTime'],
  },
  agent: { series: ['events', 'visits'], engagement: ['visitDuration'] },
};

/** What a property's row leads with: its first charted metric, so visitors, or events for an agent. */
export function leadMetric(type: PropertyType): SeriesMetric {
  return seriesMetric(propertyMetrics[type].series[0]);
}

export type Dimension =
  | 'country'
  | 'region'
  | 'city'
  | 'browser'
  | 'operatingSystem'
  | 'device'
  | 'screenSize'
  | 'referrerSource'
  | 'channel'
  | 'utmSource'
  | 'utmMedium'
  | 'utmCampaign'
  | 'page'
  | 'hostname'
  | 'entryPage'
  | 'exitPage'
  | 'botName'
  | 'botCategory'
  | 'userId'
  | 'eventName'
  | 'props';

/** One ranked list. `props` needs the custom prop's key; event names rank by events, everything else by visitors. */
export type BreakdownTab = {
  id: string;
  label: string;
  dimension: Dimension;
  propKey?: string;
  column: 'Visitors' | 'Events';
};

export type BreakdownPanel = { id: string; title: string; tabs: readonly BreakdownTab[] };

const pages: BreakdownPanel['tabs'] = [
  { id: 'top', label: 'Top', dimension: 'page', column: 'Visitors' },
  { id: 'entry', label: 'Entry', dimension: 'entryPage', column: 'Visitors' },
  { id: 'exit', label: 'Exit', dimension: 'exitPage', column: 'Visitors' },
];

const locations: BreakdownPanel = {
  id: 'locations',
  title: 'Locations',
  tabs: [
    { id: 'countries', label: 'Countries', dimension: 'country', column: 'Visitors' },
    { id: 'regions', label: 'Regions', dimension: 'region', column: 'Visitors' },
    { id: 'cities', label: 'Cities', dimension: 'city', column: 'Visitors' },
  ],
};

const systems: BreakdownTab = { id: 'systems', label: 'Systems', dimension: 'operatingSystem', column: 'Visitors' };

const devices: BreakdownTab = { id: 'devices', label: 'Devices', dimension: 'device', column: 'Visitors' };

const events: BreakdownPanel = {
  id: 'events',
  title: 'Events',
  tabs: [{ id: 'events', label: 'Events', dimension: 'eventName', column: 'Events' }],
};

/** The console's breakdown panels for each kind of property, in its order. */
export const breakdownPanels: Record<PropertyType, readonly BreakdownPanel[]> = {
  web: [
    {
      id: 'sources',
      title: 'Sources',
      tabs: [
        { id: 'channels', label: 'Channels', dimension: 'channel', column: 'Visitors' },
        { id: 'referrers', label: 'Referrers', dimension: 'referrerSource', column: 'Visitors' },
        { id: 'campaigns', label: 'Campaigns', dimension: 'utmCampaign', column: 'Visitors' },
      ],
    },
    { id: 'pages', title: 'Pages', tabs: pages },
    locations,
    {
      id: 'technology',
      title: 'Technology',
      tabs: [{ id: 'browsers', label: 'Browsers', dimension: 'browser', column: 'Visitors' }, systems, devices],
    },
    events,
  ],
  mobile: [
    { id: 'screens', title: 'Screens', tabs: pages },
    locations,
    { id: 'technology', title: 'Technology', tabs: [systems, devices] },
    events,
  ],
  agent: [
    {
      id: 'agents',
      title: 'Agents',
      tabs: [
        { id: 'models', label: 'Models', dimension: 'props', propKey: 'model', column: 'Visitors' },
        { id: 'tools', label: 'Tools', dimension: 'props', propKey: 'tool', column: 'Visitors' },
      ],
    },
    events,
  ],
};
