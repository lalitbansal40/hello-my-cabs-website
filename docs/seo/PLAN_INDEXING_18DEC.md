# hellomycabs.com: why only 1 page is indexed (18 Dec 2026)

**Input:** the owner's GSC export of 18 Dec 2026 (Coverage drilldowns, chart data to 14 Dec; Performance for 24 h, 7 d, 28 d and 3 months), the GSC screenshot (Indexed 1, Not indexed 58, 4 reasons; all 6 sitemaps read on 13 Dec with "Success"), and live checks on 18 Dec, 02:45–04:30 IST. The live checks were: curl as Googlebot on the 45 Wave 1 URLs; DNS and redirects; robots.txt; a headless Chrome render; `npm run seo:check https://www.hellomycabs.com`; `scripts/seo/page-quality.mjs`; the Amplify job list (read-only, `hmc-prod`); and the `rebuild-daily` workflow runs.
**Builds on:** `PLAN_GSC_FIX_12DEC.md` (C1–C9 shipped and deployed on 12 Dec, Amplify job 14). Nothing here redoes that work.
**Commit:** `2dfcdd0` (code), plus this file.

---

## 1. What the export says

| Bucket | URLs | Note |
|---|---|---|
| Indexed | 1 | the home page |
| Crawled – currently not indexed | 29 | 17 Wave 1 + 10 `noindex` gate pages + `http://hellomycabs.com/` + `api…/privacy`. **The newest crawl of any www page is 2026-11-21.** |
| Discovered – currently not indexed | 27 | **All 27 are Wave 1** (about, contact, 11 guide URLs, 7 city pages, airport, 6 routes), never crawled (`1970-01-01`) |
| Page with redirect | 1 | `https://hellomycabs.com/` (correct) |
| Not found (404) | 1 | `https://api.hellomycabs.com/` (correct) |

All 45 Wave 1 URLs are accounted for: 1 + 17 + 27. The "Discovered" chart fell from 57 to 30 on 8 Dec and to 27 on 12 Dec. Google dropped the `noindex` gate pages and the legal pages from that list without crawling them. The C7 link change of 12 Dec also stopped feeding it. So "Discovered" now contains only pages we *want* crawled.

Performance (3 months): 125 clicks / 9,123 impressions in total. All of them are on the home page cluster, and **6,090 impressions are still reported on `http://hellomycabs.com/`** against 3,000 on `https://www.hellomycabs.com/`. In the last 7 days it is 488 against 207. Top query: "hello my cab" (35 clicks, position 3.4). The home page also ranks for "jaipur delhi cab" (position 1.7) and "delhi jaipur taxi" (2.3), with few clicks.

## 2. Findings, ranked by how much they explain the non-indexing

**F1. Google gives this host almost no crawl demand (verified from the data; the cause is a strong hypothesis).** For four weeks no www page has been crawled, apart from the home page: the last date is 21 Nov, the day of the `739383b` deploy and of a burst of 6 crawls. The sitemaps were read on 13 Dec, and 27 Wave 1 URLs have been "Discovered" since October and are linked from the indexed home page. Google still fetched none of them. When Google knows a URL and is not crawling it, its scheduler has ranked the whole host as low value. The usual reasons are all present here:
- the domain is young (created 10 Jun 2026);
- there are almost no external links: Ghoomo's footer links only to the home page, and no directories link to the site;
- the same business, with the same phone number and the same routes, is on two other domains Google already knows: `hellomycab.com` (2017; it now returns **HTTP 500 "WordPress › Error"** on both apex and www, checked 18 Dec) and `ghoomorajasthan.com` (297 pages indexed, 118 `/cab/*` pages for the same pairs);
- the 17 pages it did crawl (3 Oct–21 Nov, in their old 520 KB, 20-FAQ versions) were all rejected.

Code cannot raise crawl demand on its own. It comes from Request Indexing and from links (§4).

**F2. The pages it did crawl read as one template (verified; that this is why they were rejected is a hypothesis, the usual reason for "Crawled – not indexed").** The visible text of `/jaipur-to-kota-cab` and `/jaipur-to-sikar-cab` was compared block by block, with city names and numbers masked. **81% of Jaipur→Kota's main text was the same blocks as Jaipur→Sikar:**

| Section | words | shared |
|---|---|---|
| Fares for this route | 298 | 298 |
| FAQ ("answered") | 360 | 307 |
| Which cab / One way or there and back | 125 | 125 |
| Arriving in Kota (the only route-specific prose) | 121 | 25 |

Six of its eight FAQ questions repeated a section of the same page (sedan/SUV fare, per-km, family car, tempo one way, round trip cheaper, round-trip billing). So each fact appeared twice on its own page, and the same sentence shapes appeared on every route. City pages had the same issue: 4 of 12 questions had word-for-word the same answer in all 7 cities. The long routes are different. Jaipur→Delhi is only 26% shared with Jaipur→Kota (2,593 words of main text), but it was rejected too. That points back to F1 as the bigger cause. `seo:check` #3 on live: 28 near-duplicate pairs, worst 75%. The masked 5-gram overlap: max 0.632.

**F3. The home page's canonical cluster is still the dead apex in Google's eyes (verified).** Two thirds of the impressions are reported on `http://hellomycabs.com/`, which Google last crawled on 30 Oct, before the apex 301 existed. Google has never processed the 301 (one hop, Caddy, checked again today). Until it does, the one indexed page carries an outdated canonical. Fix: one owner Request Indexing on that URL.

**F4. Not causes (each verified live on 18 Dec):**
- **noindex, canonical, headers:** every Wave 1 URL is 200, has `<meta robots index, follow>`, has a self-referencing absolute https://www canonical, and no X-Robots-Tag.
- **robots.txt:** allows everything and lists the 6 sitemaps. hreflang is not emitted (Hindi is off). There are no alternates.
- **Redirects:** `http://hellomycabs.com/`, `https://hellomycabs.com/` and `http://www…/` each make one 301 to `https://www.hellomycabs.com/`.
- **Content in the server HTML:** it is all there (route pages 1,600–3,000 words, prices included). A headless Chrome render as Googlebot smartphone was also run. At a 412×732 viewport the 8 `.reveal` sections below the fold have opacity 0, which is normal for scroll animation. At Google's tall render viewport (412×12000) **0 of 8 are hidden**. The CSS-only reveal is safe.
- **HTML weight:** route pages 230–300 KB, home 326 KB. About 57% of that is the RSC payload Next.js inlines (`self.__next_f`), and the visible text is about 3–5%. That is far below Google's 15 MB fetch limit, and Google strips scripts before indexing. It is a speed and cost issue, not an indexing blocker.
- **Structured data:** every block parses (TaxiService, WebSite, BreadcrumbList, Service, Product/AggregateOffer, FAQPage, WebPage). `seo:check` #8 and #14 pass: the prices match the API on 25 priced pages.
- **Sitemap lastmod:** hand-written revision dates only, no build dates. 45 URLs = Wave 1.
- **Internal links:** every Wave 1 URL is one click from the home page (footer at least). Each has 44 inbound links, and 4–44 of them are contextual. Links are not the bottleneck. The guides and the round-trip page were in the home footer only (fixed below).
- **Soft-404 signals:** none. The only empty-state line is the ratings placeholder ("ratings appear here once enough are in"). It is one honest sentence, so it was left in place.

**F5. The nightly rebuild does nothing yet (verified).** `rebuild-daily` runs every day but logs "Skipped — AMPLIFY_WEBHOOK_URL is not set". The last Amplify build is job 14 (12 Dec). Prices are correct today (`seo:check` #14 passes). The next backend fare change will go stale again until the owner adds the secret.

## 3. What changed (commit `2dfcdd0`)

| Change | Files | Before → after |
|---|---|---|
| Route FAQ asks only what the page's own sections do not show. The 6 duplicating questions are removed. Written, road, drive-time, state-tax, too-far, short-trip and search-driven questions stay. | `src/lib/route-faq.ts` | Jaipur→Kota 8 → 2 questions; Sikar 8 → 4; Kota→Delhi 8 → 4; Jaipur↔Delhi unchanged (8 written/searched) |
| City FAQ: "Which vehicles", "night charge", "how early to book" and "do I pay when I book" (the same answer in all 7 cities) are removed. "By the hour" and "local sightseeing" (both repeated the page's own `#hourly` section) now appear only on airport pages, as "by the hour". The rules are linked once to `/fares-explained#…` under the questions, as on the route pages. One unused API call is dropped. | `src/lib/city-faq.ts`, `src/app/[slug]/CityPage.tsx` | Jaipur/Sikar 12 → 6 questions |
| Home: Wave 1 routes come first among the 12 route cards (before: 6 of the 12 cards were `noindex` routes). `noindex` links in the home body, counted on the built page: 12 → 6 — route links 9 → 3 (Bikaner, Jodhpur and Udaipur remain), plus `/luxury-car`, `/char-dham-yatra` and `/rajasthan-tours`, unchanged. A "Before you go" column links the 10 road guides and the Jaipur–Delhi round trip from the body. | `src/app/page.tsx` | Wave 1 URLs linked from the home body: 30 → 41 of 45 (the other 4: about, contact, fares-explained, /guides, in the footer) |
| Honest lastmod `2026-12-18` on exactly the 22 pages whose text changed: the home page, 14 routes, 7 cities. This was measured by diffing production HTML against the build. Jaipur↔Delhi and the airport page are not in the list. | `src/lib/sitemap-entries.ts` | — |
| `seo:check` #5 is now 2–8 questions on a route. **This is a policy change, not a re-measurement:** the removed questions repeated sections of the same page, so a route with nothing written for it now asks two. The #4 word floors are **unchanged** (A 2680, B 1780, C 1500), so the thin routes stay visible as a known gap (below). Tests updated. | `scripts/audit/seo.mjs`, `scripts/test/*.mjs` | — |

Measured on the local production build against live (`page-quality.mjs`):
- **masked 5-gram overlap, worst Wave 1 route pair:** 0.632 → **0.585**;
- **median:** 0.300 → 0.297;
- **pairs over 0.25:** 79 → 76;
- **median HTML:** 239 KB → 222 KB.

`seo:check` #3 (bigram Dice): **28 → 16 problem pairs**, worst different-journey pair 75% → 74%. Not every pair improved: three rose, most likely because the questions that went were the ones with the most route-specific numbers, so what is left on the short routes is a larger share of shared blocks.

| Pair | Before | After |
|---|---|---|
| `/jaipur-to-kota-cab` ↔ `/kota-to-jaipur-cab` (reverse pair, limit 85%) | 76% | 81% |
| `/jaipur-to-kota-cab` ↔ `/delhi-to-kota-cab` | 71% | 74% |
| `/jaipur-to-delhi-airport-cab` ↔ `/jaipur-to-agra-cab` | 68% | 70% |

`seo:check` #4 under the unchanged floors: **5 tier-C routes are now below 1,500 words** (before: 0):

| Route | Words |
|---|---|
| `/jaipur-to-kota-cab` | 1,334 |
| `/kota-to-jaipur-cab` | 1,349 |
| `/delhi-to-kota-cab` | 1,435 |
| `/khatu-shyam-ji-to-jaipur-cab` | 1,495 |
| `/kota-to-delhi-cab` | 1,499 |

Untouched: the fare logic, titles ("Cab @ ₹X | One Way Taxi"), the Wave gate (`RELEASED_WAVES = []`; 1 of 45 indexed, so the gate's ≥ 80% rule does not pass), Product schema.

**The weak spot: the Kota, Sikar and Khatu routes.** They are the thinnest and the most alike of the Wave 1 pages, before and after this change. They hold nothing route-specific beyond the fares, our own trip figures and one arrival sentence: there are no driver answers (`driver.generated.ts` is empty) and no written content (`content/routes` has no entry for them). Taking the repeated questions out made them shorter and left a larger share of shared blocks, which is what #3 and #4 now show. **They need real route data, not filler.** Padding them with sentences written to be different would be the scaled-content pattern Google demotes. The cheapest real source is the drivers' route answers (stops, tolls, best time to leave): `/public/route-knowledge` → `scripts/seo/pull-driver-data.mjs`. After that, owner-checked pickup/drop places per route, as Jaipur↔Delhi has. Until then #4 stays red on these five routes on purpose.

## 4. Owner steps (off-site, ranked by impact)

1. **Request Indexing, 10 URLs a day, starting the day after this deploy.** This is the one lever that forces a crawl (F1). In URL Inspection: paste the URL → "Request indexing". Order:
   - Day 1: `http://hellomycabs.com/` (F3), `/cab-service-in-kota`, `/jaipur-airport-taxi`, `/jaipur-to-delhi-cab`, `/delhi-to-jaipur-cab`, `/cab-service-in-jaipur`, `/cab-service-in-delhi`, `/jaipur-to-kota-cab`, `/kota-to-jaipur-cab`, `/routes`.
   - Day 2: `/jaipur-to-delhi-airport-cab`, `/delhi-airport-to-jaipur-cab`, `/jaipur-to-agra-cab`, `/delhi-to-agra-cab`, `/delhi-to-chandigarh-cab`, `/delhi-to-haridwar-cab`, `/jaipur-to-khatu-shyam-ji-cab`, `/cab-service-in-khatu-shyam-ji`, `/cab-service-in-sikar`, `/jaipur-to-sikar-cab`.
   - Day 3: `/sikar-to-jaipur-cab`, `/khatu-shyam-ji-to-jaipur-cab`, `/kota-to-delhi-cab`, `/delhi-to-kota-cab`, `/cab-service-in-agra`, `/cab-service-in-chandigarh`, `/jaipur-to-delhi-round-trip-cab`, `/dzire-taxi`, `/ertiga-taxi`, `/innova-crysta-taxi`.
   - Day 4: `/guides/jaipur-delhi-by-road`, `/guides/how-to-reach-khatu-shyam`, `/guides/jaipur-sikar-by-road`, `/guides/delhi-agra-by-road`, `/guides/jaipur-agra-by-road`, `/guides/jaipur-delhi-airport-by-road`, `/tempo-traveller-12-seater-rental`, `/fares-explained`, `/about`, `/contact`.
   - Day 5: the remaining 4 guides and `/guides`.

   The "Discovered" export still showed no crawl after 21 Nov, so the 30 Nov–4 Dec request plan was either not carried out or had no effect. Please screenshot URL Inspection's "Last crawl" for one URL after Day 1.
2. **Google Business Profile:** set the website link to `https://www.hellomycabs.com/` (not the old domain), and add the 2–3 posts from `GBP_POSTS_DEC2026.md` with links to `/jaipur-to-delhi-cab` and `/cab-service-in-kota`. A verified GBP linking to the site is the strongest trust signal a new local domain can get.
3. **Play Store listing:** the app's "Website" field should be `https://www.hellomycabs.com/`. The privacy URL should be `https://www.hellomycabs.com/privacy`, not `api.…/privacy`.
4. **Old domain `hellomycab.com`:** it returns HTTP 500 on both hosts (18 Dec). Google will drop its 124 pages, and with them the only old links the brand has. If Hostinger access works, run the 301 kit in `scripts/seo/old-domain/` now, so its links pass to hellomycabs.com.
5. **Add the `AMPLIFY_WEBHOOK_URL` repository secret** (`OWNER_STEPS_GSC_12DEC.md` §2). Without it, the next fare change leaves stale prices on the site (F5).
6. **Directory listings with a link to the www site:** Justdial, Sulekha, IndiaMART, Bing Places, Apple Business Connect (`CITATIONS_21NOV.md`). Use the same name, address and phone as GBP.
7. **Do not press "Validate fix"** on "Crawled – not indexed" until most Day 1–3 URLs show a crawl date after this deploy. A failed validation only delays the next one.

## 5. Measure

| When | Check | Target |
|---|---|---|
| Deploy day | `npm run seo:check https://www.hellomycabs.com`, `npm run seo:prices` | #3 ≤ 16 pairs, #14 pass; #4 lists the 5 Kota/Khatu routes (known gap) |
| Mon 28 Dec export | "Last crawled" of Wave 1 | ≥ 20 of 44 after 18 Dec |
| Mon 4 Jan 2027 export | Wave 1 indexed; share of impressions on `http://hellomycabs.com/` | > 15%; < 30% |
| ~11 Jan 2027 | WEEKLY §10 rule (Wave 1 still < 30% four weeks after a crawl) | then propose the lean route template with driver data |
