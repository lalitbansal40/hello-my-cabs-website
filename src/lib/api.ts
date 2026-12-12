import { env } from './env';
import { listed } from './held-routes';

/**
 * The backend's public read API — the same server the driver app talks to, minus the auth.
 *
 * Everything here runs on the SERVER (these are called from server components), for two
 * reasons that both matter for ranking: the HTML a crawler receives already contains the
 * prices, and the browser never makes a second round trip to fill them in.
 *
 * Responses are cached for a day (`next.revalidate`), so a crawl does not reach Mongo.
 *
 * ⚠️ That day is NOT how new fares reach the live site. On Amplify the cached HTML is not
 * re-rendered: on 12 Dec 2026 the pages still served the pre-8 Dec fares of the 28 Nov deploy, 4 days after
 * the 8 Dec fare change (Jaipur→Delhi ₹2,800 live, ₹3,200 in the API), while pages first
 * rendered after 8 Dec were right (docs/seo/PLAN_GSC_FIX_12DEC.md F2). New fares go live with a
 * BUILD — the daily rebuild (.github/workflows/rebuild-daily.yml, 03:00 IST) with the fetch
 * cache cleared in amplify.yml preBuild — and scripts/seo/price-drift.mjs checks the live
 * pages against the API every morning. The revalidate value stays; it is harmless.
 */
const DAY = 86_400;

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Every response is tagged so it can be purged on demand.
 *
 * A day-long cache is right for prices, which barely move — but the SHAPE of a response
 * changes when the backend ships, and without a way to purge, the site serves the old
 * shape for a full day with no recourse. That is not a hypothetical: adding coordinates to
 * the city list left this site unable to book until the cache aged out. See
 * /api/revalidate.
 */
export const CACHE_TAG = 'hmc-public-api';

/**
 * ⚠️ DO NOT ADD A RETRY LOOP HERE. It was tried and measured, and it cannot work.
 *
 * The concern is real: the backend allows 120 requests a minute from one IP, a build asks
 * for about 184 distinct things — a one-way and a round-trip fare for each of the ninety
 * routes, plus the catalogue — and a rate-limited fare quietly becomes a page with no
 * price on it, because the callers use `.catch(() => null)` so that a backend outage does
 * not turn a landing page into a 500.
 *
 * But a retry that waits cannot live inside a server component. Against a proxy that
 * rate-limited the first request to each path, 184 fetches produced 30 retries; the other
 * 154 never reached the network. Bypassing the data cache did not change it, and neither
 * did making each attempt a distinct request. During static generation the framework
 * abandons and restarts a render rather than waiting out a timer, so the code after the
 * sleep is simply never reached — the same path logged its first attempt twelve times and
 * its second attempt once.
 *
 * What fixed it was asking less: /public/fares/all answers every route's fares in one
 * request (see `allFares` below), so a build makes a handful of requests, not 180. Before
 * that, on 14 Sep 2026, 72 of 84 route pages went live with no fare table. Two guards stay:
 * RoutePage refuses to build a route page without its fares, and scripts/launch-check.sh
 * checks every deployed route page for its table.
 */
async function get<T>(path: string, revalidate = DAY): Promise<T> {
  const res = await fetch(`${env.apiBaseUrl}/public${path}`, {
    next: { revalidate, tags: [CACHE_TAG] },
    headers: { accept: 'application/json' },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.ok) {
    throw new ApiError(
      body?.error?.code ?? 'REQUEST_FAILED',
      body?.error?.message ?? `GET ${path} failed`,
    );
  }
  return body.data as T;
}

// ── shapes the backend actually returns ───────────────────────────────────────
export interface City {
  name: string; // JAIPUR — the key every other endpoint takes
  label: string; // Jaipur — the one a person reads
  state: string;
  hill: boolean;
  /**
   * The city centre. Null for a city an admin added by hand that is not in the catalog —
   * a booking needs real coordinates, so those cannot be booked online rather than being
   * sent somewhere invented.
   */
  lat: number | null;
  lng: number | null;
}

export interface Vehicle {
  key: string;
  label: string;
  seats?: number;
  tripTypes: Array<'one_way' | 'round_trip' | 'local'>;
  /** Sent for the vehicles that are rented rather than run as taxis. */
  perKm?: number;
  hillPerKm?: number;
  nightCharge?: number;
}

export interface RouteSummary {
  pickup: string;
  drop: string;
  distanceKm: number | null;
  /** The km is a measured road distance, not the estimate (backend, 7 Oct 2026). Absent on an older backend. */
  distanceMeasured?: boolean;
  fromRupees: number | null;
  /** The list price of `fromRupees`, struck through — a fixed pair only (10 Oct 2026). */
  fromListRupees?: number | null;
  /**
   * True for a pair in the fixed fare table. False for a route published because people book
   * it (backend constants/demandRoutes.ts), priced on distance — never call that a published
   * fixed fare.
   */
  fixed: boolean;
}

export interface OnewayFare {
  pickup: string;
  drop: string;
  perKm: boolean;
  distanceKm?: number;
  airportSurcharge: number;
  /** GST on top (10 Oct 2026); absent from an older backend. */
  gstPercent?: number;
  /** The discount the list price shows — 0 when there is none (a per-km route, switched off). */
  discountPercent?: number;
  /** A trip through other cities (12 Oct 2026): the stops, and each leg. */
  stops?: string[];
  legs?: Array<{ from: string; to: string; km: number; fixed: boolean }>;
  vehicles: Array<{
    key: string;
    label: string;
    fare: number;
    total: number;
    /** GST on `total`, and `total` with it — rupees. */
    gst?: number;
    totalWithGst?: number;
    /** The list price of `total`, shown struck through; null on a per-km route. */
    listPrice?: number | null;
    /**
     * 12 Oct 2026: `fare`/`total` are WITHOUT the toll a fixed fare includes; the toll is
     * here, and `totalWithToll` is what the table always said. 0 on a per-km route.
     */
    tollRupees?: number;
    totalWithToll?: number;
    /** Each leg's fare, without its toll, in the order of `legs`. */
    legFares?: number[];
  }>;
}

export interface RoundtripFare {
  pickup: string;
  drop: string;
  distanceKm: number;
  /** Days the car is out — 1 unless the request gave a return date. */
  days?: number;
  billedKm: number;
  /** The km the fare covers — billedKm (backend, 10 Oct 2026; absent before). */
  includedKm?: number;
  /** Hours included for a same-day return, from the km. Null for a stay of days. */
  includedHours?: number | null;
  /** Each hour past includedHours; 0 = no hourly charge. */
  extraHourRupees?: number;
  hill: boolean;
  gstPercent?: number;
  discountPercent?: number;
  minKmPerDay: number;
  nightCharge: number;
  /** The hour (IST, 24h) after which a night is charged. */
  nightAfterHour?: number;
  vehicles: Array<{
    key: string;
    label: string;
    fare: number;
    /** This car's night allowance — a van's is more than a car's. */
    nightCharge?: number;
    /** The fare over the km billed. */
    perKm?: number;
    /** Each km past includedKm, in this car (10 Oct 2026). */
    extraPerKm?: number;
    /** GST on `fare`, and `fare` with it — rupees (10 Oct 2026). */
    gst?: number;
    totalWithGst?: number;
    /** The list price of `fare`, struck through — a fixed pair's round trip only. */
    listPrice?: number | null;
  }>;
}

/**
 * How a route's (or a city's, or the whole site's) customers rated it — counts only, never a
 * name or a comment (9 Oct 2026). From the backend's running counts (models/reviewStats).
 */
export interface ReviewSummary {
  /** Explicit upstream test markers must never become public customer feedback. */
  isSyntheticTestData?: boolean;
  /** Computed by the server from the whole review catalog, never trusted from API input. */
  eligibleForSchema?: boolean;
  count: number;
  /** One decimal. Null when there are no ratings. */
  average: number | null;
  driverCount: number;
  driverAverage: number | null;
  cabCount: number;
  cabAverage: number | null;
  /** Most ticked first; only tags ticked at least once. */
  tags: Array<{ key: string; label: string; count: number }>;
  /**
   * How many customer ratings really exist for this scope (backend, 20 Nov 2026). A summary
   * claiming more than this is never shown. Absent from an older backend.
   */
  realRatings?: number | null;
}

export interface LocalPackage {
  vehicle: string;
  label: string;
  includedHours: number;
  includedKm: number;
  baseFareRupees: number;
  extraPerHour: number;
  extraPerKm: number;
  examples: Array<{ hours: number; fareRupees: number; gstRupees?: number }>;
}

/**
 * Passengers each car takes, not counting the driver. The server sends a seat count only for
 * the round-trip vehicles, so the four cars came through with none, and the pages printed
 * "Up to 4 seats" under every one of them — an Ertiga and an Innova Crysta included, which
 * is exactly the question somebody booking for six is trying to answer. A count from the
 * server always wins over this.
 */
const SEATS: Record<string, number> = { hatchback: 4, dzire: 4, ertiga: 6, crysta: 6 };
const withSeats = (v: Vehicle): Vehicle => ({ ...v, seats: v.seats ?? SEATS[v.key] });

interface AllFares {
  count: number;
  routes: Array<{
    pickup: string;
    drop: string;
    oneway: OnewayFare | null;
    roundtrip: RoundtripFare | null;
  }>;
}

/**
 * One route's fares out of /public/fares/all, or null. The response is one URL, so Next
 * fetches it once per build worker and every page reads the cached copy. Null — a route not
 * in the list, or a backend from before the endpoint existed — sends the caller back to the
 * single-route endpoint, so the order the two are deployed in cannot break a page.
 */
async function fromAllFares(pickup: string, drop: string) {
  const all = await get<AllFares>('/fares/all').catch(() => null);
  return all?.routes.find((r) => r.pickup === pickup && r.drop === drop) ?? null;
}

const oneRoute = (pickup: string, drop: string) =>
  `pickup=${encodeURIComponent(pickup)}&drop=${encodeURIComponent(drop)}`;

/**
 * What Hello My Cab really saw on a route or from a city over the last 90 days (backend
 * services/routeInsights.ts, 20 Nov 2026): counts and shares only, every figure null below
 * 20 trips. A backend without the endpoint, or a failure, gives null and the page simply
 * leaves the block out.
 */
export interface RouteInsights {
  pickup?: string;
  drop?: string;
  city?: string;
  windowDays: number;
  asOf: string;
  demand: number | null;
  vehicleMix: Array<{ vehicle: string; share: number }> | null;
  fareRange: { lowRupees: number; highRupees: number } | null;
  timeOfDay: { morning: number; afternoon: number; evening: number; night: number } | null;
  weekendShare: number | null;
  topDrops?: string[] | null;
  distance?: { distanceKm: number; durationMin: number; provider: string; measuredAt: string } | null;
}

/** A fixed transfer's price list (backend constants/airportTransfers.ts, 21 Nov 2026). */
export type TransferCar = 'hatchback' | 'dzire' | 'ertiga' | 'crysta';
export interface Transfer {
  key: string;
  from: string;
  fromCity: string;
  zones: { zone: 'A' | 'B' | 'C'; upToKm: number; fares: Record<TransferCar, number> }[];
  localities: { name: string; km: number; zone: 'A' | 'B' | 'C' }[];
  freeWaitMinutes: number;
  waitingRupeesPer30Min: number;
  night: { fromHour: number; toHour: number; extraRupees: number } | null;
  includes: string[];
  setOn: string;
}

interface InsightsAll {
  routes: RouteInsights[];
  cities: RouteInsights[];
  asOf: string;
}

/**
 * The catalogue with one distance per route (21 Nov 2026, lib/route-distance.ts): a fixed-fare
 * route our router has measured (route-insights `distance`) carries that measured km, so every
 * list, FAQ and title prints the number its own page prints. Per-km routes keep their own km —
 * their price is made of it. Without insights (an older backend, a failed read) nothing changes.
 */
export function withMeasuredKm<R extends { pickup: string; drop: string; fixed: boolean; distanceKm: number | null; distanceMeasured?: boolean }>(
  routes: R[],
  insights: Pick<InsightsAll, 'routes'> | null,
): R[] {
  if (!insights) return routes;
  const km = new Map(
    insights.routes
      .filter((r) => r.distance?.distanceKm)
      .map((r) => [`${r.pickup}>${r.drop}`, r.distance!.distanceKm]),
  );
  return routes.map((r) => {
    const m = r.fixed ? km.get(`${r.pickup}>${r.drop}`) : undefined;
    return m ? { ...r, distanceKm: m, distanceMeasured: true } : r;
  });
}

const measuredRoutes = async () => {
  const [d, insights] = await Promise.all([
    get<{ count: number; routes: RouteSummary[] }>('/routes'),
    get<InsightsAll>('/route-insights/all').catch(() => null),
  ]);
  return { ...d, routes: withMeasuredKm(d.routes, insights) };
};

export const api = {
  cities: () => get<{ cityList: City[] }>('/cities').then((d) => d.cityList),
  vehicles: () =>
    get<{ intercity: Vehicle[]; roundTripOnly: Vehicle[] }>('/vehicles').then((d) => ({
      intercity: d.intercity.map(withSeats),
      roundTripOnly: d.roundTripOnly.map(withSeats),
    })),
  /**
   * Every pair with a real listed price — what the route PAGES are built from. Anything that
   * lists or links routes wants `listedRoutes` instead.
   */
  routes: () => measuredRoutes(),
  /**
   * The routes the site lists, links and puts in the sitemap: all of them but the ones held
   * out of search until they are priced (lib/held-routes.ts). Their pages still exist.
   */
  listedRoutes: () =>
    measuredRoutes().then((d) => {
      const routes = listed(d.routes);
      // The count behind "N routes carry a fixed, published fare" — the fixed ones only.
      return { count: routes.length, fixedCount: routes.filter((r) => r.fixed).length, routes };
    }),
  /** The one-way fares for a pair — from the all-routes answer when the pair is in it. */
  /** With stops (city keys), priced leg by leg — always asked for directly (12 Oct 2026). */
  onewayFare: async (pickup: string, drop: string, stops: string[] = []): Promise<OnewayFare> =>
    stops.length
      ? get<OnewayFare>(
          `/fare/oneway?${oneRoute(pickup, drop)}&stops=${encodeURIComponent(stops.join(','))}`,
        )
      : ((await fromAllFares(pickup, drop))?.oneway ??
        get<OnewayFare>(`/fare/oneway?${oneRoute(pickup, drop)}`)),
  /**
   * With `pickupAt` and `returnAt` (ISO instants), priced for every day the car is out — always
   * asked for directly, it is one visitor's trip. Without them, a same-day return, which is
   * what the route pages show and what the all-routes answer carries.
   */
  roundtripFare: async (
    pickup: string,
    drop: string,
    dates?: { pickupAt: string; returnAt: string } | { days: number },
  ): Promise<RoundtripFare> =>
    (!dates ? (await fromAllFares(pickup, drop))?.roundtrip : null) ??
    get<RoundtripFare>(
      `/fare/roundtrip?${oneRoute(pickup, drop)}` +
        (!dates
          ? ''
          : 'days' in dates
            ? `&days=${dates.days}`
            : `&pickupAt=${encodeURIComponent(dates.pickupAt)}&returnAt=${encodeURIComponent(dates.returnAt)}`),
    ),
  localPackages: () => get<{ packages: LocalPackage[] }>('/fare/local').then((d) => d.packages),
  /** A fixed transfer's prices — 'jaipur-airport', 'reengus-khatu'. Null when unavailable. */
  transfer: (key: 'jaipur-airport' | 'reengus-khatu' | 'jaipur-railway-station') =>
    get<Transfer>(`/transfers/${key}`).catch(() => null),
  // One request for every route and city (/route-insights/all), read by each page from the
  // cached copy — ~80 single requests would push the build into the public rate limit.
  routeInsights: (pickup: string, drop: string) =>
    get<InsightsAll>('/route-insights/all')
      .then((d) => d.routes.find((r) => r.pickup === pickup && r.drop === drop) ?? null)
      .catch(() => null),
  cityInsights: (city: string) =>
    get<InsightsAll>('/route-insights/all')
      .then((d) => d.cities.find((c) => c.city === city) ?? null)
      .catch(() => null),
  /**
   * What customers said, for every route and city at once — one request for the whole build
   * rather than one per page. Refreshed hourly, so a new review reaches the page the same day.
   */
  reviews: () =>
    get<{
      routes: Array<ReviewSummary & { pickup: string; drop: string }>;
      cities: Array<ReviewSummary & { city: string }>;
      /** Absent from a backend older than 9 Oct 2026. */
      site?: ReviewSummary;
      isSyntheticTestData?: boolean;
    }>('/reviews/all', 3600),
};

/** JAIPUR → jaipur, DELHI_AIRPORT → delhi-airport. The slug every route URL uses. */
export const toSlug = (cityKey: string): string => cityKey.toLowerCase().replace(/_/g, '-');
/** delhi-airport → DELHI_AIRPORT. */
export const fromSlug = (slug: string): string => slug.toUpperCase().replace(/-/g, '_');
