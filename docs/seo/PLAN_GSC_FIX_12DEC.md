# Plan — Search Console fix for hellomycabs.com (12 Dec 2026)

**Input:** the owner's GSC export of 12 Dec 2026 (Coverage + 5 drilldowns + Indexed list, data to 7 Dec; Performance 24 h / 7 d / 28 d / 3 months), copied read-only from the session scratchpad. Live checks were run on 12 Dec 2026 from 15:00 to 16:00 IST: curl on all 90 URLs in the export, the 6 sitemaps, robots.txt, the public fare API, `npm run seo:check https://www.hellomycabs.com`, and the old domain.
**Builds on:** `PLAN_INDEX_RANK_27NOV.md`, `LEDGER_INDEX_RANK_27NOV.md` (L0–L46), `LEDGER_KEYWORD_FILES_27NOV.md` (K0–K40), `OWNER_STEPS_INDEX_RANK_27NOV.md`. Nothing here redoes that work.
**Owner file:** `OWNER_STEPS_GSC_12DEC.md` (Hinglish).
**Implementer:** `hmc-website-seo` does §5 (C1–C9). Backend items (§7 B1–B2) and Ghoomo items (§7 G1–G2) go to their own agents.

---

## 1. What the export says

| Bucket | Pages | Validation | Same as 27 Nov? |
|---|---|---|---|
| Indexed | 1 (`https://www.hellomycabs.com/`, crawled 7 Dec) | — | yes |
| Crawled – currently not indexed | 29 | **Failed** (this round had already failed in the 27 Nov export) | **identical list, identical dates** |
| Discovered – currently not indexed | 57 | Started (an old round, running since before 20 Nov) | 50 → 57: the 7 pages that went live on 27 Nov were added (airport, Khatu ×3, 3 guides) |
| Page with redirect | 1 (`https://hellomycabs.com/`) | Failed | was "Started" on 27 Nov |
| Not found (404) | 1 (`https://api.hellomycabs.com/`) | Started | yes |
| Blocked by robots.txt | 1 (`http://www.hellomycabs.com/`, crawled 18 Jun 2026) | Started | yes |

Performance (3 months): 117 clicks, 8,475 impressions. **`http://hellomycabs.com/` has 5,735 of them (68%)** against 2,852 for `https://www.hellomycabs.com/`. Last 7 days: 422 vs 201. Clicks per week went from about 16 (Oct to mid-Nov) to about 5 (since 22 Nov). Every impression lands on the home page, because nothing else is indexed.

## 2. Findings (evidence first)

**F1. Google has not crawled one page of the site since 21 Nov, apart from the home page.** Of the 45 Wave 1 URLs, 17 were last crawled between 3 Oct and 21 Nov. The other 27 have never been crawled ("1970-01-01"); these include all 7 city pages, `/jaipur-airport-taxi`, the Khatu pages, `/about` and `/contact`. Between the 27 Nov deploy and 7 Dec, no "last crawled" date changed. Two things follow:
- None of the 27 Nov improvements (HTML halved, FAQ cut to 8, one fare table, links, new H1s) has been seen by Google. **The "Failed" on "Crawled – not indexed" is a verdict on the page versions from before 20 Nov.** It says nothing about the current pages.
- The Request Indexing plan for 30 Nov to 4 Dec (`OWNER_STEPS_INDEX_RANK_27NOV.md` §2) left no trace. A requested URL is normally fetched within a day or two, and its "last crawled" date would have moved by 7 Dec. Either the requests were not made, or Google did not act on them. The owner is asked (Hinglish file §0) to open one URL in URL Inspection and screenshot "Last crawl" and the canonical lines.

**F2. Live prices are stale. Prices on the site have not refreshed since the 28 Nov deploy (P0, ahead of any indexing request).** The backend fares changed on 8 Dec. On 12 Dec the live pages still show the 27 Nov numbers in the `<title>`, H1, meta description, fare table and Product/Offer JSON-LD:

| Page | Live (title/description) | API now (`/public/fares/all`, `/fare/oneway`) |
|---|---|---|
| `/jaipur-to-delhi-cab` | ₹2,800 | **₹3,200** (Dzire 3,600, Ertiga 4,600, Crysta 5,600) |
| `/jaipur-to-khatu-shyam-ji-cab`, `/khatu-shyam-ji-to-jaipur-cab` | ₹1,099 | **₹2,200** both ways |
| `/kota-to-delhi-cab` | ₹6,150 | **₹5,650** |
| `/jaipur-to-delhi-round-trip-cab` | ₹6,120 | ₹6,730 (round trip, hatchback) |
| `/cab-service-in-jaipur`, `/cab-service-in-khatu-shyam-ji` | "@ ₹1,099" | no fare of ₹1,099 exists any more |
| `/cab-service-in-kota` (description) | "Ajmer ₹3,350" | ₹2,950 |
| `/jaipur-to-jodhpur-cab` (noindex) | ₹5,570 | ₹3,775 |

Response headers: `x-nextjs-cache: HIT`, `x-nextjs-prerender: 1`, `cache-control: s-maxage=3600, stale-while-revalidate=31532400`, and the same HTML even with a cache-busting query string. Pages rendered on demand for the first time *after* 8 Dec are correct: `/jaipur-to-bikaner-cab` shows ₹4,700 and `/jaipur-to-udaipur-cab` shows ₹4,650, both matching the API. Pages first rendered *before* 8 Dec are stuck. So the `revalidate = 86_400` on the pages does **not** refresh anything on Amplify. The comments in `amplify.yml`, `src/lib/api.ts` and `src/app/api/revalidate/route.ts` say "prices refresh within 24h". On this evidence that is wrong. Effects: a searcher who sees "Cab @ ₹1,099" is quoted ₹2,200 at booking; the Product/Offer markup disagrees with the price actually charged, which is a structured-data policy risk; and asking Google to index now would index wrong prices. The 27 Nov live check (K38: "16/16 route title prices = `/fare/oneway`") was correct on that day. Nothing has re-run it since.

**F3. The route pages still read as one template, and the same page contradicts itself.** `seo:check` live: 31 near-duplicate pairs ≥ 65% (worst different-journey pair **77%**, `/jaipur-to-kota-cab` ↔ `/jaipur-to-sikar-cab`; 75% Kota→Jaipur ↔ Sikar→Jaipur; 74% `/dzire-taxi` ↔ `/ertiga-taxi`; 70% Kota city ↔ Sikar city). On `/jaipur-to-kota-cab` the drive time appears three ways: "Measured by road 274 km, about 3 h 55 min" (insights), "3½–4 hours" (description, map caption, from `driveTime()`), and "**5–7 hours** of driving" (FAQ, from `hoursFor()` in `src/lib/route-faq.ts`). The FAQ text is also the FAQPage JSON-LD. Every Wave 1 route with measured insights shows the same mismatch, e.g. Delhi→Chandigarh: 4 h 20 min measured vs "6–8 hours" in the FAQ. The insights block also prints "On weekends 0% of trips" on routes with 262 trips (Delhi→Chandigarh), and 0–6% everywhere. Weekends are 2/7 of the days, so the figure is implausible and reads as broken data.

**F4. Apex and www are technically right. Google just has not re-crawled the old apex URL.** Live:
- `http://hellomycabs.com/` → 301 → `https://www.hellomycabs.com/` (Caddy, one hop)
- `https://hellomycabs.com/` → 301 → www (Caddy, one hop; deep paths keep the path)
- `http://www.hellomycabs.com/` → 301 → https www (CloudFront)
- Trailing slash → 308 to the slashless URL
- Every canonical is absolute `https://www…` and self-referencing (the home page's is `https://www.hellomycabs.com`, equivalent to the URL with a trailing slash)
- All 6 sitemaps list only `https://www` URLs: exactly the 45 Wave 1 URLs, groups 5/8/17/4/11, all 200
- robots.txt allows all and lists the 6 sitemaps; no hreflang is emitted (Hindi is off)

The apex 301 went live on 21 Nov (`77c544a`). Google last crawled `http://hellomycabs.com/` on **30 Oct**, so it has never seen that redirect. That is why 2/3 of impressions are still reported on the http apex URL. Fix: one owner Request Indexing on `http://hellomycabs.com/`. No code change.

**F5. The old domain changed state.** On 27 Nov `hellomycab.com` served the old WordPress site (117 pages). On 12 Dec **both `hellomycab.com` and `www.hellomycab.com` return HTTP 500 "WordPress › Error"** (server `hcdn`, Hostinger). Google will start dropping its 124 indexed URLs. That removes the duplicate, but it also throws away the 2017 domain's links unless a 301 is set up. If the owner can get into Hostinger now (even without GoDaddy), the 301 kit in `scripts/seo/old-domain/` can run from the hosting side. This is now time-sensitive.

**F6. The domain is young and has little authority of its own.** `hellomycabs.com` was created on 10 Jun 2026 (whois). The sister site links only to the home page (one footer link on ghoomorajasthan.com). Ghoomo also has **118 indexable `/cab/{a}-to-{b}` pages (+118 Hindi)** for the same pairs, priced from the same backend. The text overlap is low: a 5-gram containment of 2% between Ghoomo's and our Jaipur–Delhi pages. So this is the same business with the same offer on two domains, not copied text. Ghoomo's prices are stale too (₹2,800 Jaipur–Delhi).

**F7. Nothing on our side blocks indexing technically.** No Wave 1 URL has noindex, a canonical to another URL, a redirect, a 4xx/5xx, or is missing from the sitemap. TTFB for Googlebot is 50–140 ms. The not-indexed state is Google's choice (F1, F3, F6) plus our deliberate gate.

## 3. Decisions

**3.1 Why "Crawled – not indexed" failed validation.** Google looked at the old versions of 17 Wave 1 pages (crawled 3 Oct to 21 Nov) and declined them. What we know about those versions (27 Nov baseline, L0): 520 KB of HTML, 100 KB of inline CSS repeated, 20 FAQ entries, the fare table printed twice, and masked overlap up to 0.72. All of that was on a 5-month-old domain with no links, while the established old site carried the same business, phone and routes. Rendering is not the cause: the pages are server-rendered and the content and prices are in the raw HTML. Canonicals are not the cause either: all self, all absolute. **Verdict: quality and duplication on a low-trust new domain. The fixes already shipped on 27 Nov have not been evaluated yet.** The next validation should start only after C1–C3 are live, so Google re-crawls pages with correct prices and no contradictions.

**3.2 The Wave gate stays (≥ 80% of Wave 1 indexed, "Discovered" not rising).** The owner wants more pages indexed. Opening Wave 2 now does not do that: Google is not fetching even the 44 Wave 1 pages it already knows. Turning 33 more templated route pages to `index` adds URLs to a queue that is not moving and spreads a crawl budget that is close to zero. The way to get more pages indexed is to get Wave 1 crawled and accepted (C1–C3 + owner requests + external links). After that the gate opens Wave 2 by itself. **Re-evaluate with the 4 Jan 2027 export.** The weekly.md §10 "4 weeks → propose a lean static template" rule should count from the C1 deploy, not from 27 Nov, because Google has not seen the 27 Nov pages. Earliest date to decide on that: ~11 Jan 2027.

**3.3 The sitemap needs no additions.** It already lists every indexable URL: 45 = Wave 1, all 200, all self-canonical, and the 3 legal pages stay out (P10). Putting `noindex` pages into a sitemap would contradict the gate. The only sitemap change is honest `lastmod` on the pages whose prices change in the C1 rebuild (C2).

**3.4 Apex:** nothing to change in Caddy, CloudFront or DNS. One owner Request Indexing on `http://hellomycabs.com/`, then watch the share of impressions on it fall in Performance → Pages.

## 4. Findings per URL (all 90 URLs in the export)

Classes: **a** = Wave 1, technically fine, needs a crawl → owner request (after C1); **b-fare** = Wave 1 but showing stale prices → C1 first; **b-gate** = `noindex, follow` by our own gate, intentional, opened only by `release-wave.mjs`. When Google crawls these they move to "Excluded by noindex tag", which is the right outcome. **c** = correctly not indexed (redirect, API host, legal pages under P10).

Live = HTTP status on 12 Dec (redirect → final). Every b-gate row is 200 + self canonical + not in a sitemap. No row has an X-Robots-Tag except the API host.

| # | Class | GSC reason | URL | Last crawled | Live | Robots | Canonical | Sitemap | Wave 1 | Price vs API | Action |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | a | Crawled–NI | /delhi-airport-to-jaipur-cab | 2026-10-03 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 2 | a | Crawled–NI | /delhi-to-agra-cab | 2026-10-03 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 3 | a | Crawled–NI | /delhi-to-chandigarh-cab | 2026-10-04 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 4 | a | Crawled–NI | /delhi-to-haridwar-cab | 2026-10-04 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 5 | a | Crawled–NI | /delhi-to-jaipur-cab | 2026-11-21 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 6 | a | Crawled–NI | /dzire-taxi | 2026-10-14 | 200 | index, follow | self | vehicles | W1 |  | Request Indexing (after the fare rebuild) |
| 7 | a | Crawled–NI | /ertiga-taxi | 2026-10-06 | 200 | index, follow | self | vehicles | W1 |  | Request Indexing (after the fare rebuild) |
| 8 | a | Crawled–NI | /fares-explained | 2026-10-09 | 200 | index, follow | self | core | W1 |  | Request Indexing (after the fare rebuild) |
| 9 | a | Crawled–NI | /innova-crysta-taxi | 2026-10-09 | 200 | index, follow | self | vehicles | W1 |  | Request Indexing (after the fare rebuild) |
| 10 | a | Crawled–NI | /jaipur-to-agra-cab | 2026-10-18 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 11 | a | Crawled–NI | /jaipur-to-delhi-airport-cab | 2026-11-21 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 12 | a | Crawled–NI | /jaipur-to-kota-cab | 2026-11-21 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 13 | a | Crawled–NI | /kota-to-jaipur-cab | 2026-11-21 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 14 | a | Crawled–NI | /routes | 2026-11-21 | 200 | index, follow | self | core | W1 |  | Request Indexing (after the fare rebuild) |
| 15 | a | Crawled–NI | /tempo-traveller-12-seater-rental | 2026-10-09 | 200 | index, follow | self | vehicles | W1 |  | Request Indexing (after the fare rebuild) |
| 16 | a | Discovered–NI | /about | 1970-01-01 | 200 | index, follow | self | core | W1 |  | Request Indexing (after the fare rebuild) |
| 17 | a | Discovered–NI | /cab-service-in-agra | 1970-01-01 | 200 | index, follow | self | cities | W1 |  | Request Indexing (after the fare rebuild) |
| 18 | a | Discovered–NI | /cab-service-in-chandigarh | 1970-01-01 | 200 | index, follow | self | cities | W1 |  | Request Indexing (after the fare rebuild) |
| 19 | a | Discovered–NI | /cab-service-in-delhi | 1970-01-01 | 200 | index, follow | self | cities | W1 |  | Request Indexing (after the fare rebuild) |
| 20 | a | Discovered–NI | /cab-service-in-sikar | 1970-01-01 | 200 | index, follow | self | cities | W1 |  | Request Indexing (after the fare rebuild) |
| 21 | a | Discovered–NI | /contact | 1970-01-01 | 200 | index, follow | self | core | W1 |  | Request Indexing (after the fare rebuild) |
| 22 | a | Discovered–NI | /delhi-to-kota-cab | 1970-01-01 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 23 | a | Discovered–NI | /guides | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 24 | a | Discovered–NI | /guides/delhi-agra-by-road | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 25 | a | Discovered–NI | /guides/delhi-chandigarh-by-road | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 26 | a | Discovered–NI | /guides/delhi-haridwar-by-road | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 27 | a | Discovered–NI | /guides/group-travel-which-vehicle | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 28 | a | Discovered–NI | /guides/how-to-reach-khatu-shyam | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 29 | a | Discovered–NI | /guides/jaipur-agra-by-road | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 30 | a | Discovered–NI | /guides/jaipur-delhi-airport-by-road | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 31 | a | Discovered–NI | /guides/jaipur-delhi-by-road | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 32 | a | Discovered–NI | /guides/jaipur-sikar-by-road | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 33 | a | Discovered–NI | /guides/one-way-or-round-trip | 1970-01-01 | 200 | index, follow | self | guides | W1 |  | Request Indexing (after the fare rebuild) |
| 34 | a | Discovered–NI | /jaipur-airport-taxi | 1970-01-01 | 200 | index, follow | self | cities | W1 |  | Request Indexing (after the fare rebuild) |
| 35 | a | Discovered–NI | /jaipur-to-sikar-cab | 1970-01-01 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 36 | a | Discovered–NI | /sikar-to-jaipur-cab | 1970-01-01 | 200 | index, follow | self | routes | W1 | ok | Request Indexing (after the fare rebuild) |
| 37 | a | Indexed | / | 2026-12-07 | 200 | index, follow | self | core | W1 |  | Indexed. Nothing; owner checks Google-selected canonical in URL Inspection |
| 38 | b-fare | Crawled–NI | /jaipur-to-delhi-cab | 2026-11-21 | 200 | index, follow | self | routes | W1 | STALE ₹2,800→₹3,200 | Fix stale fare first (C1), then Request Indexing |
| 39 | b-fare | Crawled–NI | /jaipur-to-delhi-round-trip-cab | 2026-10-18 | 200 | index, follow | self | routes | W1 | STALE ₹6,120→₹6,730 (RT hatch) | Fix stale fare first (C1), then Request Indexing |
| 40 | b-fare | Discovered–NI | /cab-service-in-jaipur | 1970-01-01 | 200 | index, follow | self | cities | W1 | STALE ₹1,099 (no such fare now) | Fix stale fare first (C1), then Request Indexing |
| 41 | b-fare | Discovered–NI | /cab-service-in-khatu-shyam-ji | 1970-01-01 | 200 | index, follow | self | cities | W1 | STALE ₹1,099 (no such fare now) | Fix stale fare first (C1), then Request Indexing |
| 42 | b-fare | Discovered–NI | /cab-service-in-kota | 1970-01-01 | 200 | index, follow | self | cities | W1 | STALE in description: Ajmer ₹3,350→₹2,950 | Fix stale fare first (C1), then Request Indexing |
| 43 | b-fare | Discovered–NI | /jaipur-to-khatu-shyam-ji-cab | 1970-01-01 | 200 | index, follow | self | routes | W1 | STALE ₹1,099→₹2,200 | Fix stale fare first (C1), then Request Indexing |
| 44 | b-fare | Discovered–NI | /khatu-shyam-ji-to-jaipur-cab | 1970-01-01 | 200 | index, follow | self | routes | W1 | STALE ₹1,099→₹2,200 | Fix stale fare first (C1), then Request Indexing |
| 45 | b-fare | Discovered–NI | /kota-to-delhi-cab | 1970-01-01 | 200 | index, follow | self | routes | W1 | STALE ₹6,150→₹5,650 | Fix stale fare first (C1), then Request Indexing |
| 46 | b-gate | Crawled–NI | /chandigarh-to-delhi-cab | 2026-10-09 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 47 | b-gate | Crawled–NI | /delhi-to-agra-round-trip-cab | 2026-10-09 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 48 | b-gate | Crawled–NI | /delhi-to-agra-tempo-traveller-12-seater | 2026-10-06 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 49 | b-gate | Crawled–NI | /delhi-to-dehradun-cab | 2026-10-04 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 50 | b-gate | Crawled–NI | /haridwar-to-delhi-cab | 2026-10-09 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 51 | b-gate | Crawled–NI | /jaipur-to-delhi-innova-crysta | 2026-10-06 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 52 | b-gate | Crawled–NI | /jaipur-to-jodhpur-cab | 2026-10-04 | 200 | noindex, follow | self | - | - | STALE ₹5,570→₹3,775 | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs — fare also stale, fixed by C1 |
| 53 | b-gate | Crawled–NI | /jaipur-to-udaipur-cab | 2026-10-04 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 54 | b-gate | Crawled–NI | /luxury-car | 2026-10-09 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 55 | b-gate | Crawled–NI | /noida-to-jaipur-cab | 2026-10-09 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 56 | b-gate | Discovered–NI | /agra-to-delhi-cab | 1970-01-01 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 57 | b-gate | Discovered–NI | /agra-to-jaipur-cab | 1970-01-01 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 58 | b-gate | Discovered–NI | /ajmer-to-jaipur-cab | 1970-01-01 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 59 | b-gate | Discovered–NI | /cab-service-in-ajmer | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 60 | b-gate | Discovered–NI | /cab-service-in-delhi-airport | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 61 | b-gate | Discovered–NI | /cab-service-in-haridwar | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 62 | b-gate | Discovered–NI | /cab-service-in-noida | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 63 | b-gate | Discovered–NI | /chandigarh-to-jaipur-cab | 1970-01-01 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 64 | b-gate | Discovered–NI | /delhi-to-agra-innova-crysta | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 65 | b-gate | Discovered–NI | /delhi-to-chandigarh-round-trip-cab | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 66 | b-gate | Discovered–NI | /delhi-to-haridwar-innova-crysta | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 67 | b-gate | Discovered–NI | /delhi-to-haridwar-round-trip-cab | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 68 | b-gate | Discovered–NI | /delhi-to-haridwar-tempo-traveller-12-seater | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 69 | b-gate | Discovered–NI | /force-urbania-rental | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 70 | b-gate | Discovered–NI | /guides/jaipur-ajmer-by-road | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 71 | b-gate | Discovered–NI | /hatchback-taxi | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 72 | b-gate | Discovered–NI | /jaipur-to-agra-innova-crysta | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 73 | b-gate | Discovered–NI | /jaipur-to-agra-round-trip-cab | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 74 | b-gate | Discovered–NI | /jaipur-to-agra-tempo-traveller-12-seater | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 75 | b-gate | Discovered–NI | /jaipur-to-ajmer-cab | 1970-01-01 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 76 | b-gate | Discovered–NI | /jaipur-to-ajmer-round-trip-cab | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 77 | b-gate | Discovered–NI | /jaipur-to-chandigarh-cab | 1970-01-01 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 78 | b-gate | Discovered–NI | /jaipur-to-chandigarh-round-trip-cab | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 79 | b-gate | Discovered–NI | /jaipur-to-delhi-tempo-traveller-12-seater | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 80 | b-gate | Discovered–NI | /jodhpur-to-jaipur-cab | 1970-01-01 | 200 | noindex, follow | self | - | - | ok | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 81 | b-gate | Discovered–NI | /tempo-traveller-14-seater-rental | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 82 | b-gate | Discovered–NI | /tempo-traveller-16-seater-rental | 1970-01-01 | 200 | noindex, follow | self | - | - |  | Intentional (gate): noindex, follow, not in sitemap. No request. Opens only via release-wave.mjs |
| 83 | c | 404 | https://api.hellomycabs.com/ | 2026-08-05 | 404 | - / X-Robots: noindex, nofollow | - | - | - |  | Nothing; API host, 404 + noindex is correct |
| 84 | c | Crawled–NI | http://hellomycabs.com/ | 2026-10-30 | 301→www/ | index, follow | self | - | - |  | Owner: Inspect + Request Indexing once, so Google sees the 301 (crawled 30 Oct, before the 301) |
| 85 | c | Crawled–NI | https://api.hellomycabs.com/privacy | 2026-09-07 | 200 | noindex, follow / X-Robots: noindex, nofollow | https://www.hellomycabs.com/privacy | - | - |  | Nothing; noindex already, drops by itself (optional 301 → www/privacy, B2) |
| 86 | c | Redirect | https://hellomycabs.com/ | 2026-12-07 | 301→www/ | index, follow | self | - | - |  | Nothing; do NOT press Validate (redirect is intended) |
| 87 | c | Robots | http://www.hellomycabs.com/ | 2026-06-18 | 301→www/ | index, follow | self | - | - |  | Nothing (crawled 18 Jun, before launch; now 301). Optional Inspect + Request |
| 88 | c (legal, P10) | Discovered–NI | /privacy | 1970-01-01 | 200 | index, follow | self | - | - |  | Leave (P10: indexable, not in sitemap); never request |
| 89 | c (legal, P10) | Discovered–NI | /refund | 1970-01-01 | 200 | index, follow | self | - | - |  | Leave (P10: indexable, not in sitemap); never request |
| 90 | c (legal, P10) | Discovered–NI | /terms | 1970-01-01 | 200 | index, follow | self | - | - |  | Leave (P10: indexable, not in sitemap); never request |

Summary: **37 a + 8 b-fare = 45 Wave 1** (44 not indexed + the home page) · **37 b-gate** (10 crawled on their old indexable versions in Oct, 27 discovered through internal links) · **8 c**.

---

## 5. Changes for `hmc-website-seo`, in order

Rules: fares only from the API; no new indexable page; do not touch `RELEASED_WAVES`; owner decisions D1 (route title "Cab @ ₹X | One Way Taxi"), P3 (Product schema on), P10 and P4 stay; commit by path; no Co-Authored-By.

### Quick wins (≤ 1 day, one deploy)

**C1 — Fresh fares on every page (P0).**
1. `amplify.yml`, `preBuild`, right after the line that moves `.next-cache` back to `.next/cache`, add:
   `- rm -rf .next/cache/fetch-cache` with a comment: "fares must be read from the API at every build; a restored fetch cache served stale fares (ledger L2, 27 Nov; live titles 12 Dec)". Leave the Turbopack cache alone.
2. New `scripts/seo/price-drift.mjs` (and `"seo:prices": "node scripts/seo/price-drift.mjs"` in `package.json`). Input: the live `sitemap.xml`, plus every `routePath` of `/public/routes` that answers 200. For each page:
   - **route pages:** the `@ ₹X` in the `<title>`, the H1 price and the JSON-LD `AggregateOffer.lowPrice` must all equal the cheapest `oneway.vehicles[].fare` for the pair in `/public/fares/all`;
   - **`/jaipur-to-delhi-round-trip-cab`:** compare with the cheapest `roundtrip.vehicles[].fare`;
   - **city pages:** the title price and every "{City} ₹N" in the meta description must equal that pair's `fromRupees` (copy the selection rule from `CityPage.tsx` / `generateMetadata`, do not invent one);
   - **`/jaipur-airport-taxi`:** `zones[0].fares.dzire` from `/public/transfers/jaipur-airport`.
   Print a table and exit 1 on any mismatch. Call it at the end of `scripts/seo/after-deploy.sh`.
3. New `.github/workflows/rebuild-daily.yml`:
   - `on: schedule: cron '30 21 * * *'` (03:00 IST) plus `workflow_dispatch`;
   - job 1: `curl -fsS -X POST -H 'Content-Type: application/json' -d '{}' "$AMPLIFY_WEBHOOK_URL"`, where the secret `AMPLIFY_WEBHOOK_URL` is created by the owner (Hinglish file §2);
   - job 2, scheduled at 04:00 IST: checkout, `node scripts/seo/price-drift.mjs`. A failed run emails the repo owner.
   Without the secret, job 1 must skip with a clear message, not fail.
4. Correct the three comments that promise "prices refresh within 24 h via revalidate": `amplify.yml` (top ⚠️ block), `src/lib/api.ts` (header), `src/app/api/revalidate/route.ts`. Each should cite the 12 Dec evidence (28 Nov HTML still served on 12 Dec, 4 days after the 8 Dec fare change; pages first rendered after 8 Dec correct) and name the daily rebuild as the mechanism. Keep `revalidate = 86_400` in place; it is harmless.
5. Deploy (the push triggers Amplify), then run `npm run seo:prices` against production. **Done = 0 mismatches**: Jaipur→Delhi ₹3,200, Jaipur↔Khatu ₹2,200, Kota→Delhi ₹5,650, Kota city description Ajmer ₹2,950, Jaipur and Khatu city titles not ₹1,099. Then run IndexNow (`scripts/seo/indexnow.mjs`) for the changed URLs.
   *Measured by:* `seo:prices` exit 0 on deploy day and on every daily run; the ledger records the before/after table.

**C2 — Honest `lastmod` for the repriced pages.** In `src/lib/sitemap-entries.ts`, next to `TEXT_REVISED`:
- add `const FARES_REVISED = new Date('<C1 deploy date>')`;
- add `const FARE_REVISED_PATHS = new Set([...])` containing the pages whose visible prices changed in C1, taken from the `price-drift` "before" table. On 12 Dec that is `/jaipur-to-delhi-cab`, `/jaipur-to-delhi-round-trip-cab`, `/jaipur-to-khatu-shyam-ji-cab`, `/khatu-shyam-ji-to-jaipur-cab`, `/kota-to-delhi-cab`, `/cab-service-in-jaipur`, `/cab-service-in-khatu-shyam-ji`, `/cab-service-in-kota`, plus `/routes` and `/` if their visible fares or counts changed;
- for those paths, set `lastModified: newer(<existing>, FARES_REVISED)`. No other lastmod moves.
*Measured by:* the live `sitemap.xml` and the group sitemaps show the deploy date on exactly those URLs; the test 'index set' still counts 45.

**C3 — One drive time per page.**
- `src/lib/route-faq.ts`: add `drive?: string` to `RouteFaqInput`. In the "How long does the {A} to {B} drive take?" answer, the "too far for one day" answer (≥ 500 km) and the answer near line 301, use `drive ?? hoursFor(km)`.
- `src/app/[slug]/RoutePage.tsx`: pass the existing `drive` (line ~99, `driveTime(dist)`) into `buildRouteFaq({...})` (line ~155).
- `src/app/[slug]/RouteVariantPage.tsx` (`/jaipur-to-delhi-round-trip-cab` is Wave 1): replace the three `hoursFor(km)` uses (lines ~215, ~594, ~686) with `driveTime(routeDistance({ row, insights, fareKm }))`, as `src/app/[slug]/page.tsx` does. Fetch the route insights the way `RoutePage` does if the variant page does not have them yet.
- Test in `scripts/test/rank.mjs`: on every built Wave 1 route page, the hours phrase in the meta description, the map caption and the FAQ "How long" answer are the same string.
*Measured by:* the test, plus a live spot check: `/jaipur-to-kota-cab` FAQ says "3½–4 hours", not "5–7".

**C4 — Remove the implausible weekend figure.** `src/components/landing/RouteInsights.tsx` lines ~65–66: drop the `'On weekends'` line, with a comment pointing to backend check B1. Values of 0–6% on samples up to 294 trips cannot be right when weekends are 28% of days. Keep every other insight.
*Measured by:* the line is absent on route pages; `test:rank` passes.

**C5 — `/jaipur-airport-taxi` description (101 chars, `seo:check` #2 fails).** In `src/app/jaipur-airport-taxi/page.tsx` `generateMetadata`, change the third sentence `'Outstation from the airport at Jaipur fares. Call 24×7.'` to `'Outstation cabs from the terminal too, 24×7.'`. With today's data the description becomes ~140 characters ("Jaipur Airport taxi from ₹549 to the city, parking & GST included. 45 min free waiting after landing. Outstation cabs from the terminal too, 24×7."). The title stays as it is.
*Measured by:* `seo:check` #2 passes (120–155).

### Next 2–4 weeks

**C6 — Make route pages less alike, using facts we already hold.** Target: `seo:check` #3 worst different-journey pair **< 65%** (now 77%), masked `<main>` overlap max **< 0.55** (`page-quality.mjs`; 0.627 on 27 Nov), with no page losing its fare table, insights or written content. No new claims.
- a. `RoutePage.tsx` → `<PickupAreas … about={leaving?.about} …>`. When the text is the city's shared note (no `content.pickupAreas` / `content.pickupPlaces`), pass `firstSentence(leaving.about)` (the helper is at line ~120) and a link "Pickup areas in {A}" → `${cityPath(pickup)}#pickup`. Do this only when `pickupHasPage`; otherwise keep the full note. In `CityPage.tsx`, add `id="pickup"` to the "Pickup in {A}" `<h2>` (line ~349). This is the same treatment L13 gave the arrival note.
- b. `src/components/landing/RouteDetail.tsx` "{A} to {B}, in context" (line ~258): keep the heading and the link list. Cut the generic sentence "and other routes run into {B} too — useful if you are coming back a different way (all of them are on the routes page)" down to the ranking clause ("Of the N routes we price out of A, this is the …").
- c. `AtTheOtherEnd` (same file), the hourly-hire block: one sentence with this city's local price and a link to the city page's hourly section. The full text lives on the city page.
- d. Re-run `page-quality.mjs`, `seo:check`, `qa:quality`. Rewrite `quality-baseline.json` only if the numbers are better (weekly.md §11).
- e. Car pages (`/dzire-taxi` ↔ `/ertiga-taxi` 74%): same method for the shared "on rent in Jaipur" routes list (show each car's own fares first). This one is lower priority.
*Measured by:* the two numbers above, before and after, recorded in the ledger.

**C7 — Stop feeding Google's queue with `noindex` URLs from Wave 1 pages.** In `RoutePage.tsx` (~line 233), `variantLinks` now lists every variant page out of the pickup city. The Jaipur→Kota page links "Jaipur to Agra by Innova Crysta", "Jaipur to Ajmer round trip" and so on, all `noindex`. 11 of the 27 non-Wave-1 "Discovered" URLs are exactly these round-trip / by-car variant pages (the rest: 7 held routes, 4 held cities, 4 held cars, 1 held guide). Keep only `v.drop === drop` (this route's own variants) plus the road guide. Cross-route variants stay reachable from their own route page and `/routes`, so none becomes an orphan (check with `crawl-audit.py`).
*Measured by:* the local crawl's count of distinct `noindex` URLs linked from Wave 1 pages (before/after); the non-Wave-1 share of "Discovered" in the next exports.

**C8 — Queue the new 8 Dec routes in the waves. This does not index anything.** In `src/lib/indexing-tiers.ts`:
- add `['JAIPUR', 'BIKANER']` to `WAVE2_ROUTES`. Reasons: owner fixed fare ₹4,700 (8 Dec, live API); Bikaner has 97 pickups/90 d (`KEYWORD_FILES_PAGE_DECISIONS_27NOV.csv`); the page is already live as `noindex, follow`.
- classify `KOTA→UDAIPUR` (₹4,100), `KOTA→JODHPUR` (₹4,950) and `KOTA→JAISALMER` (₹8,550) with the same autocomplete count used for `KEYWORD_MAP_ROUTES_27NOV.csv`: ≥ 8 suggestions → `WAVE2_ROUTES`, some → `WAVE3_ROUTES`, none → `NO_DEMAND_ROUTES`. Write the count in a comment.
- update the tier-3 count in `scripts/test/seo-recovery.mjs`.
*Measured by:* tests pass; the pages stay `noindex`, outside the sitemaps; `release-wave.mjs --wave 2` lists Jaipur→Bikaner.

**C9 — Make `seo:check` measure the current policy.** `scripts/audit/seo.mjs` checks #4 (words) and #5 (questions: "tier A wants 20") still use the targets from before 27 Nov. L14 deliberately capped the FAQ at 8, so #5 fails on all 16 routes every run and hides real failures. Set #5 to "6–8 questions, equal to the FAQPage count" and #4 to the post-27 Nov floors (take them from the current median, -10%). Add a #14: "title / H1 / JSON-LD price = API" that reuses `price-drift.mjs` logic.
*Measured by:* `seo:check` against production fails only on real problems (#3 until C6 lands).

### Waits on data (do not build now)

| Item | Waits on | Then |
|---|---|---|
| Release Wave 2 | Wave 1 ≥ 80% indexed and "Discovered" not rising (`release-wave.mjs`) | the tool, as designed |
| Lean static route template (weekly.md §10) | 4 weeks after C1 with Wave 1 still < 30% → ~11 Jan 2027 | a proposal with an A/B on 3 routes |
| Bikaner city page | ≥ 3 priced routes out of Bikaner (`NO_PAGE_CITIES` rule spirit; there is 1 today) | `city-pages.ts` does it by itself |
| Jaipur railway station page | owner station fares (E1) | `TRANSFERS['jaipur-railway-station']`, page already built |
| Delhi Airport ↔ Delhi/Noida | fares out of `FARE_HOLD` (owner) | normal wave |
| Hindi | gate + a Hindi reader (`HINDI_LIVE`, `HINDI_REVIEWED`) | — |

## 6. New pages: what the queries justify

Query clusters from `Queries.csv` (3 months) and the page each one belongs to:

| Searches (impr, avg pos) | Page | Decision |
|---|---|---|
| one way taxi service in kota 150 (2.4), kota taxi service 142 (8.9), best taxi service in kota 103, kota taxi 76, taxi service in kota 58, cab service in kota 29, kota taxi service number 19, kota taxi booking 17 | `/cab-service-in-kota` (Wave 1, **never crawled**) | **No new page.** The page exists, with the Kota outstation table (after C1 it also shows the new Kota→Udaipur/Jodhpur/Jaisalmer fares from the API) and the hourly packages. It needs a crawl: owner request, day 1 |
| jaipur airport taxi 116 (2.2), taxi service in jaipur airport 80 (1.7), jaipur airport taxi service 46, airport taxi service in jaipur 29, taxi at jaipur airport 13, prepaid taxi 3+3 | `/jaipur-airport-taxi` (Wave 1, never crawled) | **No new page.** Owner request, day 1; C5 |
| jaipur delhi cab 132 (1.7), delhi jaipur taxi 159 (2.3), delhi jaipur cab 147, delhi jaipur one way cab 88 … | `/jaipur-to-delhi-cab`, `/delhi-to-jaipur-cab` | No new page. C1 (₹3,200), validation |
| taxi service in jaipur 198 (27), jaipur taxi service 143 (27), cab service in jaipur 36 | `/cab-service-in-jaipur` (never crawled) | No new page. C1 (title ₹1,099 is wrong), request day 1 |
| cab service in delhi 30, taxi service in delhi 57, delhi cab service 22 | `/cab-service-in-delhi` | No new page. Request day 1 |
| taxi service in reengus 66 (16), taxi service ringas 3+2, taxi in khatu 20, khatu cab service 13 | `/cab-service-in-khatu-shyam-ji` (has the `#reengus` section with the live Reengus→Khatu transfer: ₹449 hatchback, 19 km) | **No separate Reengus page** (one transfer = doorway risk). C1 fixes the stale ₹1,099 |
| taxi service vasant kunj 25 (4.2), vasant kunj taxi service 19, south delhi taxi service 19, mahipalpur 4 | — | **No locality pages** (doorway). Served by the Delhi city page |
| jaipur to jodhpur distance 3, jodhpur to jaipur distance 1, one way taxi from udaipur to kota 1 | Jaipur→Jodhpur, Kota→Udaipur (exist, noindex) | Too little demand; wave queue (C8) |
| jaipur to bikaner — no GSC query; keyword decisions CSV: Bikaner 97 pickups/90 d | `/jaipur-to-bikaner-cab` (exists, noindex, ₹4,700) | Wave 2 queue (C8) |

**Conclusion: no new page is justified now.** Every query cluster with real impressions already has a page; Google has simply not crawled it. Building more pages for the same searches would compete with pages that are not yet crawled. Candidates when the gate opens: Jaipur→Bikaner (route template `[slug]/RoutePage.tsx`, sitemap group `routes`), then the Kota→Udaipur/Jodhpur/Jaisalmer routes as C8 classifies them.

## 7. Outside this repo

- **B1 (backend, read-only check):** `src/services/routeInsights.ts summarise()` computes the weekend day correctly from `t.at` + IST. So check whether `pickupAt` / `scheduledAt` are stored shifted, or as day-only values that fall on a weekday. Use a dev copy or a fixture test, never production writes. Put the line back on the site only when the numbers make sense.
- **B2 (backend/Caddy, optional):** `https://api.hellomycabs.com/privacy` (200, `X-Robots-Tag: noindex, nofollow`; 5 impressions in 3 months, 0 in 28 days) → `301` to `https://www.hellomycabs.com/privacy`, so the app-store link keeps working and the API host has no page Google can show. The owner reloads Caddy.
- **G1 (Ghoomo, `hmc-ghoomo-web`):** the same stale-fare problem: `ghoomorajasthan.com/cab/jaipur-to-delhi` shows ₹2,800 against ₹3,200 in the API. Apply the C1 pattern there (Ghoomo stays on its own host and payment setup).
- **G2 (owner decision, low priority):** Ghoomo has 118 indexable `/cab/*` pages for the same pairs and fares. The text is different (2% overlap), so the duplication is of the offer, not of the copy. Recommendation: Hello My Cab owns the "A to B cab/taxi" searches. On Ghoomo's `/cab/*` pages for the 16 Wave 1 pairs, add one visible contextual link to the matching hellomycabs.com route page ("Book this one-way on Hello My Cab"). Revisit `noindex` on Ghoomo's duplicates only if Search Console shows a Ghoomo page as Google's choice for those queries.

## 8. Measurement and dates

| When | Check | Target |
|---|---|---|
| C1 deploy day (aim: Mon 14 Dec) | `npm run seo:prices` · `seo:check` · live headers · IndexNow | 0 price mismatches; checks #1, #2, #7–#13 pass |
| Daily 04:00 IST | GitHub job `price-drift` | green |
| Owner days 1–5 after deploy | Request Indexing (45 URLs) + one validation (Hinglish file) | done, with screenshots |
| Mon 21 Dec export | "Last crawled" of Wave 1 | ≥ 20 of 44 crawled after the deploy |
| Mon 28 Dec export | Wave 1 indexed (`gsc-weekly.mjs --prev-coverage`) | > 15%; Discovered (Wave 1) falling |
| Mon 4 Jan 2027 export | Wave 1 indexed; gate | ≥ 30% → continue; ≥ 80% → `release-wave.mjs --wave 2` |
| Weekly | Performance → Pages: share of impressions on `http://hellomycabs.com/` | 68% → < 20% by 4 Jan |
| After C6 | `seo:check` #3, `page-quality.mjs` overlap | < 65%, < 0.55 |

## 9. Sources (competitor and SERP check, 12 Dec)

The SERPs for "jaipur to delhi one way cab fare" and "one way taxi service in kota" are led by aggregators (MakeMyTrip, Uber intercity, OneWay.Cab, CabBazar) and competitors' Google Business Profile landing pages. Listed fares for Jaipur→Delhi: MakeMyTrip from ~₹2,480 (+ taxes), OneWay.Cab from ₹3,440 all-inclusive, Triveni Cabs from ₹3,300 sedan. Our ₹3,200 hatchback + GST + toll sits in that band; there is no reason to change the title shape. For "Reengus to Khatu Shyam taxi" no competitor page shows a fare, and the results are mass-generated "X to Reengus" pages, which is exactly the doorway pattern we avoid.
- [Uber — Jaipur to Delhi intercity](https://www.uber.com/en-IN/blog/intercity-to-delhi)
- [MakeMyTrip — Jaipur to New Delhi cab](https://www.makemytrip.com/car-rental/jaipur-new_delhi-cab-services.html)
- [OneWay.Cab — Jaipur to Delhi taxi](https://oneway.cab/jaipur/jaipur-to-delhi-taxi)
- [Triveni Cabs — Jaipur to Delhi one way](https://www.trivenicabs.in/one-way-cab/jaipur-to-delhi)
- [CabBazar — one way cab in Kota](https://cabbazar.com/one-way-cab-in-kota)
- [OneWay.Cab — Kota to Jaipur](https://oneway.cab/kota/kota-to-jaipur-taxi)
- [MakeMyTrip — Jaipur airport to Jaipur cabs](https://www.makemytrip.com/car-rental/airport-cabs-from-jaipur_international_airport-to-jaipur.html)
- [CabBazar — Jaipur to Reengus](https://cabbazar.com/taxi/cab/jaipur-to-reengus)
