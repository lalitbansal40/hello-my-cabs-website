#!/usr/bin/env node
/**
 * Price drift — does the site show the fares the backend charges? (12 Dec 2026,
 * docs/seo/PLAN_GSC_FIX_12DEC.md C1)
 *
 *   npm run seo:prices                                   # https://www.hellomycabs.com
 *   node scripts/seo/price-drift.mjs http://localhost:3100
 *   node scripts/seo/price-drift.mjs <host> --api https://api.hellomycabs.com/api/v1 --json out.json
 *
 * Why: on 12 Dec 2026 the live pages still showed the pre-8 Dec fares of the 28 Nov deploy in the
 * <title>, the H1, the description and the Product/Offer JSON-LD — 4 days after the backend fares changed on 8 Dec
 * (Jaipur→Delhi ₹2,800 live, ₹3,200 in the API; Khatu ₹1,099 vs ₹2,200). A searcher quoted one
 * price and charged another, and markup that disagrees with the price charged.
 *
 * Pages: every URL of the host's /sitemap.xml, every route page of /public/routes that answers
 * 200 (the noindex ones too — a visitor still lands on them), and the city page of every
 * pickup that answers 200. Compared with the API, never with a number written here:
 *   route page     title "@ ₹X", H1 "@ ₹X", JSON-LD AggregateOffer.lowPrice and the
 *                  description's "from ₹X" = the cheapest one-way fare of the pair in
 *                  /public/fares/all (`total ?? fare`, as the page prints it);
 *   round trip     title, H1, lowPrice, description = the cheapest same-day round trip;
 *   route by car   title, H1 = that car's one-way fare (its round trip when it has none);
 *   city page      title "@ ₹X" = the cheapest listed route out of the city (the held pairs
 *                  of src/lib/held-routes.ts left out, as [slug]/page.tsx does), and every
 *                  "{Town} ₹N" of the description = that pair's fromRupees;
 *   /jaipur-airport-taxi  title and description = zone A Dzire of /public/transfers/jaipur-airport.
 *
 * Prints one line per page and exits 1 on any mismatch (2 when it cannot run at all: no API,
 * no sitemap). Plain Node, no dependencies — the daily GitHub job runs it after a checkout.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const DEFAULT_HOST = 'https://www.hellomycabs.com';
const DEFAULT_API = 'https://api.hellomycabs.com/api/v1';

// ── Paths, built the way src/lib/slug.ts builds them ──────────────────────────
const dash = (k) => k.toLowerCase().replace(/_/g, '-');
export const routePath = (a, b) => `/${dash(a)}-to-${dash(b)}-cab`;
export const roundPath = (a, b) => routePath(a, b).replace(/-cab$/, '-round-trip-cab');
export const cityPath = (c) => `/cab-service-in-${dash(c)}`;
const CAR_SLUG = {
  crysta: 'innova-crysta',
  tt_12: 'tempo-traveller-12-seater',
  tt_14: 'tempo-traveller-14-seater',
  tt_16: 'tempo-traveller-16-seater',
  urbania: 'force-urbania',
};
export const carPath = (a, b, v) => `${routePath(a, b).replace(/-cab$/, '')}-${CAR_SLUG[v] ?? v.replace(/_/g, '-')}`;
export const cityTitle = (key) =>
  key.toLowerCase().split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

/** The pairs of `const HELD` in src/lib/held-routes.ts — listed nowhere, so not in a city's "from". */
export function heldPairs(src = readFileSync(new URL('../../src/lib/held-routes.ts', import.meta.url), 'utf8')) {
  const m = src.match(/const HELD[^=]*= \[([\s\S]*?)\n\]/);
  if (!m) return new Set();
  const body = m[1].split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  return new Set([...body.matchAll(/\['([A-Z_]+)', '([A-Z_]+)'\]/g)].map(([, a, b]) => `${a}>${b}`));
}

// ── Reading a page ────────────────────────────────────────────────────────────
const unescape = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#([0-9]+);/g, (_, d) => String.fromCodePoint(+d));
const num = (s) => (s == null ? null : Number(String(s).replace(/,/g, '')));
const atPrice = (s) => num(s?.match(/@\s*₹\s?([\d,]+)/)?.[1]);

/** The prices a page states: title, H1, description, every AggregateOffer.lowPrice. */
export function readPrices(html) {
  const title = unescape(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
  const h1 = unescape((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  const description = unescape(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '');
  const lowPrices = [];
  const walk = (x) => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== 'object') return;
    if (x['@type'] === 'AggregateOffer' && x.lowPrice != null) lowPrices.push(Number(x.lowPrice));
    Object.values(x).forEach(walk);
  };
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      walk(JSON.parse(m[1]));
    } catch {
      // seo:check #8 reports broken JSON-LD; nothing to compare here.
    }
  }
  return { title, h1, description, lowPrices };
}

// ── The API ───────────────────────────────────────────────────────────────────
async function getJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.ok) throw new Error(`GET ${url} → ${res.status}`);
  return body.data;
}

/** Everything the comparison needs, read once: fares, catalogue, the airport transfer. */
export async function loadApi(apiBase = DEFAULT_API) {
  const base = `${apiBase.replace(/\/+$/, '')}/public`;
  const [fares, catalogue, airport] = await Promise.all([
    getJson(`${base}/fares/all`),
    getJson(`${base}/routes`),
    getJson(`${base}/transfers/jaipur-airport`).catch(() => null),
  ]);
  return { base, fares: fares.routes, routes: catalogue.routes, airport, held: heldPairs() };
}

const minOf = (xs) => {
  const ok = xs.filter((n) => Number.isFinite(n) && n > 0);
  return ok.length ? Math.min(...ok) : null;
};

/**
 * What a path should show, from the API — or null when the path is not a priced page this
 * script knows. `checks` is the list of [field, pattern] the page must carry.
 */
export function expectedFor(path, api) {
  const byPair = new Map(api.fares.map((r) => [`${r.pickup}>${r.drop}`, r]));
  for (const r of api.routes) {
    const f = byPair.get(`${r.pickup}>${r.drop}`);
    const oneLow = minOf((f?.oneway?.vehicles ?? []).map((v) => v.total ?? v.fare));
    const roundLow = minOf((f?.roundtrip?.vehicles ?? []).map((v) => v.fare));
    if (path === routePath(r.pickup, r.drop)) {
      // The page's AggregateOffer lists every car one way AND round trip, so its lowPrice is
      // the lower of the two — a pair whose round trip is cheaper than one way (Delhi→Noida)
      // rightly says so.
      return { kind: 'route', price: oneLow, ldPrice: minOf([oneLow, roundLow]), fields: ['title', 'h1', 'ld', 'description'] };
    }
    if (path === roundPath(r.pickup, r.drop)) {
      return { kind: 'round trip', price: roundLow, fields: ['title', 'h1', 'ld', 'description'] };
    }
    for (const v of new Set([...(f?.oneway?.vehicles ?? []), ...(f?.roundtrip?.vehicles ?? [])].map((x) => x.key))) {
      if (path !== carPath(r.pickup, r.drop, v)) continue;
      const one = f?.oneway?.vehicles.find((x) => x.key === v);
      const round = f?.roundtrip?.vehicles.find((x) => x.key === v);
      return { kind: 'by car', price: one ? (one.total ?? one.fare) : (round?.fare ?? null), fields: ['title', 'h1'] };
    }
  }
  const city = [...new Set(api.routes.map((r) => r.pickup))].find((c) => path === cityPath(c));
  if (city) {
    const from = api.routes.filter((r) => r.pickup === city && !api.held.has(`${r.pickup}>${r.drop}`));
    return {
      kind: 'city',
      price: minOf(from.map((r) => r.fromRupees)),
      fields: ['title'],
      towns: new Map(from.filter((r) => r.fromRupees).map((r) => [cityTitle(r.drop), r.fromRupees])),
    };
  }
  if (path === '/jaipur-airport-taxi') {
    return { kind: 'airport', price: api.airport?.zones?.[0]?.fares?.dzire ?? null, fields: ['title', 'airportDescription'] };
  }
  return null;
}

/**
 * The comparison for one page: [{ field, page, api }]; a row is a mismatch when page ≠ api.
 * Null when the path carries no price this script checks.
 */
export function checkPage(path, html, api) {
  const want = expectedFor(path, api);
  if (!want || want.price == null) return null;
  const p = readPrices(html);
  const rows = [];
  for (const field of want.fields) {
    if (field === 'title') rows.push({ field, page: atPrice(p.title), api: want.price });
    if (field === 'h1') rows.push({ field, page: atPrice(p.h1), api: want.price });
    if (field === 'ld') rows.push({ field, page: p.lowPrices.length ? Math.min(...p.lowPrices) : null, api: want.ldPrice ?? want.price });
    // A route description says "from ₹X"; only checked when it says a price at all.
    if (field === 'description') {
      const d = num(p.description.match(/from ₹\s?([\d,]+)/)?.[1]);
      if (d != null) rows.push({ field, page: d, api: want.price });
    }
    if (field === 'airportDescription') {
      const d = num(p.description.match(/₹\s?([\d,]+)/)?.[1]);
      rows.push({ field: 'description', page: d, api: want.price });
    }
  }
  if (want.kind === 'city') {
    // "… one way to Ajmer ₹2,950, Delhi ₹3,200, Agra ₹3,350, fixed …"
    const list = p.description.match(/one way to (.*?), fixed/)?.[1] ?? '';
    for (const m of list.matchAll(/([A-Z][A-Za-z ]*?) ₹([\d,]+)/g)) {
      const town = m[1].trim();
      rows.push({ field: `description ${town}`, page: num(m[2]), api: want.towns.get(town) ?? null });
    }
  }
  return { kind: want.kind, rows, ok: rows.every((r) => r.page === r.api) };
}

// ── Running against a host ────────────────────────────────────────────────────
const fmt = (n) => (n == null ? '—' : `₹${n.toLocaleString('en-IN')}`);

async function fetchPage(host, path) {
  try {
    const res = await fetch(host + path, { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
    return { status: res.status, html: res.status === 200 ? await res.text() : '' };
  } catch (e) {
    return { status: 0, html: '', error: String(e?.message ?? e) };
  }
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

export async function run({ host = DEFAULT_HOST, apiBase = DEFAULT_API, json = null, log = console.log } = {}) {
  host = host.replace(/\/+$/, '');
  let api;
  try {
    api = await loadApi(apiBase);
  } catch (e) {
    log(`✗ cannot read the API (${apiBase}): ${e.message}`);
    return 2;
  }
  const sitemap = await fetchPage(host, '/sitemap.xml');
  const fromSitemap = [...sitemap.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/^https?:\/\/[^/]+/, '') || '/');
  if (!fromSitemap.length) {
    log(`✗ no sitemap at ${host}/sitemap.xml (status ${sitemap.status}) — is the server running?`);
    return 2;
  }
  const inSitemap = new Set(fromSitemap);
  const paths = [
    ...new Set([
      ...fromSitemap,
      ...api.routes.map((r) => routePath(r.pickup, r.drop)),
      ...[...new Set(api.routes.map((r) => r.pickup))].map(cityPath),
    ]),
  ].filter((p) => expectedFor(p, api));

  const results = await pool(paths, 6, async (path) => {
    const page = await fetchPage(host, path);
    if (page.status !== 200) return { path, status: page.status, skipped: true, inSitemap: inSitemap.has(path) };
    const c = checkPage(path, page.html, api);
    return c ? { path, status: 200, inSitemap: inSitemap.has(path), ...c } : { path, status: 200, skipped: true };
  });

  const checked = results.filter((r) => !r.skipped);
  const bad = checked.filter((r) => !r.ok);
  // A sitemap URL that does not answer 200 is seo:check #7's to report; here it is noted.
  const missing = results.filter((r) => r.skipped && r.inSitemap && r.status !== 200);

  log(`Price drift — ${host} vs ${api.base}  (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`);
  for (const r of checked.sort((a, b) => Number(a.ok) - Number(b.ok) || a.path.localeCompare(b.path))) {
    const cells = r.rows.map((x) => `${x.field} ${fmt(x.page)}${x.page === x.api ? '' : ` ≠ API ${fmt(x.api)}`}`).join(' · ');
    log(`${r.ok ? '✓' : '✗'} ${r.path}${r.inSitemap ? '' : ' (noindex)'}  [${r.kind}]  ${cells}`);
  }
  for (const r of missing) log(`! ${r.path} in the sitemap answered ${r.status}`);
  log(`\n${checked.length} pages compared, ${bad.length} with a price that is not the API's.`);
  if (json) {
    writeFileSync(json, JSON.stringify({ host, api: api.base, at: new Date().toISOString(), results }, null, 2));
    log(`wrote ${json}`);
  }
  return bad.length ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(name);
    return i === -1 ? null : args[i + 1];
  };
  const host = args.find((a, i) => !a.startsWith('--') && !['--api', '--json'].includes(args[i - 1])) ?? process.env.BASE_URL ?? DEFAULT_HOST;
  const code = await run({ host, apiBase: opt('--api') ?? process.env.API_BASE_URL ?? DEFAULT_API, json: opt('--json') });
  process.exit(code);
}
