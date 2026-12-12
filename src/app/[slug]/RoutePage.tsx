import { HINDI_REVIEWED } from '@/lib/indexing-tiers';
import { hiRouteLine } from '@/content/hi/lines';
import { isTier1Route } from '@/lib/indexing-tiers';
import Link from 'next/link';
import { api } from '@/lib/api';
import { listed } from '@/lib/held-routes';
import { citiesWithPages } from '@/lib/city-pages';
import { cityPageName, cityPath, cityTitle, routePath } from '@/lib/slug';
import { JsonLd, breadcrumbSchema, faqSchema, serviceSchema, webPageSchema } from '@/lib/schema';
import { FaresChecked, faresCheckedAt } from '@/components/site/FaresChecked';
import { env } from '@/lib/env';
import { directionFrom } from '@/lib/geo';
import { rupees } from '@/lib/seo';
import { driveTime, routeDistance } from '@/lib/route-distance';
import {
  AtTheOtherEnd,
  JourneyContext,
  OneWayVsRound,
  ReverseRoute,
  WhichVehicle,
  perKm,
} from '@/components/landing/RouteDetail';
import { RouteRoad } from '@/components/landing/RouteRoad';
import { DropPlaces, MultiDayRoundTrip, PickupAreas } from '@/components/landing/TierA';
import { LiveRatingSummary } from '@/components/landing/LiveRatingSummary';
import { RouteInsights } from '@/components/landing/RouteInsights';
import { labelMap } from '@/lib/vehicle-name';
import { routeReviews, reviewsTrusted } from '@/lib/reviews';
import { buildRouteFaq } from '@/lib/route-faq';
import { isBusiestRoute } from '@/lib/route-tiers';
import { publishedVariants } from '@/lib/variant-pages';
import searchQueries from '@/content/queries.json';
import { routeContent } from '@/content/routes';
import { guidePath } from '@/content/guides';
import { roadGuideFor } from '@/content/guides/roads';
import { cityNote, cityPickup } from '@/content/cities';
import { BookingWidget } from '@/components/BookingWidget';
import { RouteBanner } from '@/components/site/RouteBanner';
import { Counter } from '@/components/site/Counter';
import { WhatsAppFab } from '@/components/site/WhatsAppFab';
import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { StickyBookBar } from '@/components/site/StickyBookBar';
import { Icon } from '@/components/site/Icons';
import { Faq } from '@/components/site/Faq';
import { FareTable } from '@/components/landing/FareTable';
import { Included } from '@/components/landing/Included';
import { OnThisPage } from '@/components/site/OnThisPage';

/** "a, b and c" */
const listOf = (xs: ReadonlyArray<string>, last = 'and') =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} ${last} ${xs[xs.length - 1]}`;

/** "Delhi Airport (IGI)" — the airport as people search it ("igi airport to jaipur taxi"). */
const igi = (label: string) => (label === 'Delhi Airport' ? 'Delhi Airport (IGI)' : label);

export async function RoutePage({ pickup, drop }: { pickup: string; drop: string }) {
  const [cities, vehicles, oneway, roundtrip, all, packages, reviews] = await Promise.all([
    api.cities().catch(() => []),
    api.vehicles().catch(() => ({ intercity: [], roundTripOnly: [] })),
    api.onewayFare(pickup, drop).catch(() => null),
    api.roundtripFare(pickup, drop).catch(() => null),
    api.routes().catch(() => ({ count: 0, routes: [] })),
    api.localPackages().catch(() => []),
    routeReviews(pickup, drop),
  ]);
  const ratingsLive = await reviewsTrusted();
  // What our own trips on this road look like (backend route-insights, 20 Nov 2026). Null —
  // a quiet route, or a backend without it — and the block is simply left out.
  const insights = await api.routeInsights(pickup, drop);

  // A route page without its fares is what went live 72 times on 14 Sep 2026: the build ran
  // into the API's rate limit and every page it was refused rendered an empty fare table.
  // Refuse to build one instead — the deploy fails and the complete previous version stays
  // live. Only at build time: a failed revalidation later keeps serving the page it has.
  if (process.env.NEXT_PHASE === 'phase-production-build' && (!oneway || !roundtrip)) {
    throw new Error(
      `No fares for ${pickup} → ${drop} at build time — refusing to publish the page without them`,
    );
  }

  const from = cities.find((c) => c.name === pickup);
  const to = cities.find((c) => c.name === drop);
  const A = from?.label ?? cityTitle(pickup);
  const B = to?.label ?? cityTitle(drop);
  // A fixed-fare route's own row carries the measured road distance once there is one
  // (backend constants/roadDistances.ts, 6 Oct 2026) — its price does not depend on km, so
  // the true number is what the page says. Otherwise the fare's own km, as before.
  const listedRow = all.routes.find((r) => r.pickup === pickup && r.drop === drop);
  // One distance everywhere (lib/route-distance.ts, 21 Nov 2026): the road our router measured
  // when there is one, the same number the title and the map print.
  const dist = routeDistance({
    row: listedRow,
    insights,
    fareKm: roundtrip?.distanceKm ?? oneway?.distanceKm,
  });
  const km = dist?.km;
  const measuredDistance = dist?.measured === true;
  const drive = dist ? driveTime(dist) : '';
  const cheapest = Math.min(
    ...[...(oneway?.vehicles ?? []).map((v) => v.total ?? v.fare)].filter((n) => n > 0),
  );
  const fromRupees = Number.isFinite(cheapest) ? cheapest : 0;
  const content = routeContent(pickup, drop);
  // The cheapest same-day round trip, with its car's name (Khatu line, 27 Nov 2026).
  const khatuRound = (() => {
    const low = [...(roundtrip?.vehicles ?? [])].filter((v) => v.fare > 0).sort((x, y) => x.fare - y.fare)[0];
    const car = low ? [...vehicles.intercity, ...vehicles.roundTripOnly].find((v) => v.key === low.key) : null;
    return low && car ? { fare: low.fare, label: car.label } : null;
  })();
  // Arriving in B is the thing that is genuinely different in each direction — everything
  // else about a symmetric route (the fare table, the policies) is identical both ways and
  // legitimately so. A note written for the route wins over the city's own.
  const note = cityNote(drop);
  const leaving = cityPickup(pickup);
  const arriving = cityPickup(drop);
  // 27 Nov 2026 (PROMPT_INDEX_RANK_27NOV Step 3): the city's own arrival note is the same on
  // every route into that city, so a route page shows its first sentence only — the whole note
  // lives on the city page. A note written for this route is the route's own and stays whole.
  const firstSentence = (t: string) => (t.match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim();
  const arrival = content.arrival ?? (note?.arrival ? firstSentence(note.arrival) : undefined);
  const arrivalNote = content.arrival ? undefined : note?.drop;
  // The pair's "by road" guide (content/guides/roads.ts), turned to face this direction: the
  // road and the towns in the order this trip passes them. Six pairs have one (6 Oct 2026);
  // the rest show nothing here rather than a guessed road.
  const guide = roadGuideFor(pickup, drop);
  const road = guide
    ? {
        highway: guide.highway,
        // The two ends are not towns on the way (the Agra guide lists Noida and Agra).
        via: (guide.a === pickup ? [...guide.via] : [...guide.via].reverse()).filter(
          (t) => t !== A && t !== B && t !== cityTitle(pickup) && t !== cityTitle(drop),
        ),
        alternative: guide.alternative,
        onTheWay: guide.onTheWay,
        href: guidePath(guide.slug),
      }
    : null;
  const askedWhichRoad = (content.faq ?? []).some((x) => /which road/i.test(x.q));
  // "Delhi, Delhi Airport or Noida?" (7 Oct 2026): the places at the far end (or the near
  // end) that are booked as routes of their own — with their real fares and km beside this
  // one's, because the cheapest is not always the one people expect (Jaipur → Delhi Airport
  // is less than Jaipur → Delhi).
  const siblings = (content.ownRoutes ?? [])
    .map(([p, d]) => all.routes.find((r) => r.pickup === p && r.drop === d))
    .filter((r): r is NonNullable<typeof r> => Boolean(r && r.fromRupees));
  const siblingsAtDrop = siblings.filter((r) => r.pickup === pickup);
  const siblingsAtPickup = siblings.filter((r) => r.drop === drop);
  const choice =
    siblingsAtDrop.length > 0
      ? { side: 'drop' as const, rows: siblingsAtDrop }
      : siblingsAtPickup.length > 0
        ? { side: 'pickup' as const, rows: siblingsAtPickup }
        : null;
  const faq = buildRouteFaq({
    A,
    B,
    km,
    // The drive time the hero, the description and the map caption print — the FAQ (and its
    // FAQPage schema) says the same, not a second estimate (12 Dec 2026, PLAN_GSC_FIX_12DEC C3).
    drive: drive || undefined,
    oneway,
    roundtrip,
    vehicles: [...vehicles.intercity, ...vehicles.roundTripOnly],
    extra: [
      ...(content.faq ?? []),
      // The road, from the guide — for every direction a guide covers, once.
      ...(road && !askedWhichRoad
        ? [
            {
              q: `Which road does the ${A} to ${B} cab take?`,
              a: `The usual road is ${road.highway}, through ${listOf(road.via)}.${
                road.alternative ? ` Some drivers take ${road.alternative}.` : ''
              } The driver may take another way for traffic or for where you are being dropped.`,
            },
          ]
        : []),
    ],
    driver: content.driver,
    states: { from: from?.state, to: to?.state },
    // What people really type about this route (scripts/seo/queries.mjs) — a question is
    // added only for a kind of search that exists for it.
    queries: (searchQueries as Record<string, string[]>)[`${pickup}-${drop}`],
  });
  const path = routePath(pickup, drop);
  const checkedAt = faresCheckedAt();

  // Routes this page may link to. The held ones (lib/held-routes.ts) still have pages, but
  // nothing on the site points at them until they are priced.
  const linkable = listed(all.routes);
  // Places with their own route (the airport, Noida) — only the ones the site links to.
  const ownRoutes = (content.ownRoutes ?? []).filter(([p, d]) =>
    linkable.some((r) => r.pickup === p && r.drop === d),
  );
  // Two and three days of a round trip, for the routes that show it. Day one is the fare the
  // page already has.
  const multiDay =
    (content.multiDay || isBusiestRoute(pickup, drop)) && roundtrip
      ? [
          { days: 1, fare: roundtrip },
          ...(
            await Promise.all(
              [2, 3].map((days) =>
                api
                  .roundtripFare(pickup, drop, { days })
                  .then((fare) => ({ days, fare }))
                  .catch(() => null),
              ),
            )
          ).filter((x): x is { days: number; fare: NonNullable<typeof roundtrip> } => x !== null),
        ]
      : [];

  // Other routes out of the same city — the internal links that get these pages found.
  // Six at most, Wave 1 first (27 Nov 2026): every route from the same city listed the same
  // ten links in the same order; /routes and the city page list them all.
  const related = linkable
    .filter((r) => r.pickup === pickup && r.drop !== drop)
    .sort((x, y) => Number(isTier1Route(y.pickup, y.drop)) - Number(isTier1Route(x.pickup, x.drop)))
    .slice(0, 6);

  // Where B is from A. The one fact about a journey that is genuinely opposite in each
  // direction, and the reason this page and its reverse are no longer the same text.
  const direction = directionFrom(from, to);
  const allVehicles = [...vehicles.intercity, ...vehicles.roundTripOnly];
  const back = linkable.find((r) => r.pickup === drop && r.drop === pickup);
  // A route people book that is not in the fixed table: priced on distance. The page says so
  // and never calls it a published fixed fare.
  const onDistance = all.routes.find((r) => r.pickup === pickup && r.drop === drop)?.fixed === false;
  // Only cities with three routes or more have a page — Jodhpur, with one, is not linked.
  const withPages = citiesWithPages(all.routes);
  const pickupHasPage = withPages.has(pickup);
  const sharedPickupNote = Boolean(
    pickupHasPage && leaving?.about && !content.pickupAreas && !content.pickupPlaces,
  );
  // This route's own variant pages (lib/route-variants.ts) — its round trip, its cars — and
  // nothing else. Until 12 Dec 2026 every variant out of the pickup city was listed here, so a
  // Wave 1 page such as Jaipur→Kota linked "Jaipur to Agra by Innova Crysta", "Jaipur to Ajmer
  // round trip" and more, all `noindex` — 11 of the 27 non-Wave-1 "Discovered" URLs in Search
  // Console were these (PLAN_GSC_FIX_12DEC C7). A cross-route variant is still linked from its
  // own route page and from /routes, so none becomes an orphan.
  const variantLinks = (await publishedVariants(all.routes).catch(() => []))
    .filter((v) => v.pickup === pickup && v.drop === drop)
    .map((v) => ({
      href: v.path,
      label: `${cityTitle(v.pickup)} to ${cityTitle(v.drop)} ${
        v.vehicle ? `by ${allVehicles.find((x) => x.key === v.vehicle)?.label ?? v.vehicle}` : 'round trip'
      }`,
    }));
  // The pair's "by road" guide, from either direction: the road, the towns, both fares.
  if (guide) {
    variantLinks.push({
      href: guidePath(guide.slug),
      label: `${cityTitle(guide.a)} to ${cityTitle(guide.b)} by road: the guide`,
    });
  }

  return (
    <>
      <JsonLd data={breadcrumbSchema([
        { name: 'Home', path: '/' },
        pickupHasPage
          ? { name: cityPageName(pickup, A), path: cityPath(pickup) }
          : { name: 'Routes', path: '/routes' },
        { name: `${A} to ${B}`, path },
      ])} />
      {fromRupees > 0 ? (
        <JsonLd
          data={serviceSchema({
            name: `${A} to ${B} taxi`,
            description: `One-way and round-trip taxi from ${A} to ${B}${km ? `, about ${km} km` : ''}. ${onDistance ? 'Priced on distance, fixed when you book' : 'Fixed fare'}, driver included.`,
            path,
            serviceType: 'Outstation taxi service',
            areaServed: [A, B],
            rating: reviews,
            // The map is drawn only when there is a distance, the same as on the page.
            ...(km ? { image: `${path}/map.svg` } : {}),
            // The route's card (the same PNG its link shares with) — a search result's
            // thumbnail comes from a raster picture, not the SVG map (9 Oct 2026).
            photo: `${path}/opengraph-image/card`,
            // Every vehicle the fare table prints, at the price it prints — the one-way
            // total where there is one, the round-trip fare for the vehicles that only run
            // those. A price in the markup that is not on the page is a penalty.
            offers: [
              ...(oneway?.vehicles ?? []).map((v) => ({
                name: `${v.label} — one way`,
                price: v.total ?? v.fare,
              })),
              ...(roundtrip?.vehicles ?? []).map((v) => ({
                name: `${v.label} — round trip`,
                price: v.fare,
              })),
            ],
          })}
        />
      ) : null}
      <JsonLd data={faqSchema(faq)} />
      <JsonLd
        data={webPageSchema({
          path,
          name: `${A} to ${B} taxi`,
          ...(fromRupees > 0 ? { about: `${env.siteUrl}${path}#service` } : {}),
        })}
      />

      <Header />

      <section
        id="book"
        // The sticky bar jumps here; the margin keeps the form clear of the sticky header.
        className="hmc-route-hero hero-ground grain vignette relative scroll-mt-16 overflow-hidden text-white"
      >
        {/* No photograph in this hero, on purpose.
            A road picture was tried here on 29 Sep 2026 and measured: on a phone it became
            the Largest Contentful Paint and took the route pages from 0.84 s to 2.11 s,
            the city pages to 2.23 s and the vehicle pages to 2.10 s — past the 1.5 s
            budget, on the pages that carry this site's traffic. Eager loading only moves
            the cost earlier. The texture here is the grain, the vignette and the grid,
            which cost nothing to paint. */
        }
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="hmc-route-grid relative mx-auto grid max-w-6xl 2xl:max-w-7xl items-center gap-14 px-5 pb-24 pt-14 md:grid-cols-[1fr_minmax(330px,380px)] lg:grid-cols-[1.15fr_minmax(400px,452px)] lg:gap-16 lg:pb-32 lg:pt-20">
          <div>
            <nav aria-label="Breadcrumb" className="rise rise-1 text-small text-white/60 [&_a]:inline-block [&_a]:py-3 [&_a]:-my-3">
              <Link href="/" className="hover:text-white">Home</Link>
              <span className="mx-2">/</span>
              {pickupHasPage ? (
                <Link href={cityPath(pickup)} className="hover:text-white">{A}</Link>
              ) : (
                <Link href="/routes" className="hover:text-white">Routes</Link>
              )}
              <span className="mx-2">/</span>
              <span className="text-white/70">{B}</span>
            </nav>

            {/* The fare in the heading (9 Oct 2026), the way the results above ours put it —
                the same figure as the title and the fare table. */}
            <h1 className="rise rise-2 font-display mt-6 text-balance text-h1">
              {/* 27 Nov 2026 (PROMPT_INDEX_RANK_27NOV Step 7.1): "{a} to {b} taxi service" is how the
                  searches are typed (Google autocomplete), so it leads the heading; "cab" and the
                  fare stay. Delhi Airport is named the way people search it: IGI. */}
              {fromRupees > 0
                ? `${igi(A)} to ${igi(B)} Taxi Service — One Way Cab @ ${rupees(fromRupees)}`
                : `${igi(A)} to ${igi(B)} Taxi Service`}
            </h1>

            {/* The first sentence is the answer, with the numbers in it: this is the line
                an AI summary lifts, and the one a reader checks before anything else. */}
            <p className="rise rise-3 mt-6 max-w-md text-pretty text-lead text-white/75">
              {/* The first line is the one quoted on its own, so it says what is added: on a
                  fixed fare the toll comes on the bill (12 Oct 2026), on a per-km one the road. */}
              {fromRupees > 0
                ? `A ${A} to ${B} taxi starts at ${rupees(fromRupees)} one way, ${
                    onDistance ? 'plus toll on the road' : 'plus toll and GST on the bill'
                  }. `
                : ''}
              {km
                ? `${B} is ${measuredDistance ? '' : 'about '}${km} km ${direction ? `${direction} of ` : 'from '}${A}, ${drive} of driving. `
                : ''}
              {onDistance
                ? 'The fare is worked out on the distance and fixed when you book, and the driver is included.'
                : 'The fare is fixed when you book, and the driver is included.'}
              {/* "door to door" (owner's keyword file, 27 Nov 2026) — how every trip runs. */}
              {` A private cab, door to door: picked up at your address in ${A}, dropped at yours in ${B}.`}
            </p>
            {/* Hindi line — only once a Hindi reader has checked it (HINDI_REVIEWED, 27 Nov 2026). */}
            {HINDI_REVIEWED && hiRouteLine(pickup, drop, fromRupees, km) ? (
              <p lang="hi" className="rise rise-3 mt-3 max-w-md text-body text-white/75">
                {hiRouteLine(pickup, drop, fromRupees, km)}
              </p>
            ) : null}

            <FaresChecked at={checkedAt} className="rise rise-3 mt-3 text-white/55" />
            {km ? (
              <p className="rise rise-3 mt-2 text-small text-white/55">
                {measuredDistance ? 'Road distance from the route data.' : 'Road distance is an estimate.'}{' '}
                Driving time is estimated from distance; traffic and stops can change it.
              </p>
            ) : null}

            <dl className="rise rise-4 mt-10 flex flex-wrap gap-x-12 gap-y-6 border-t border-white/10 pt-8">
              {/* The figure counts up when it scrolls into view; the finished number is what
                  the server rendered, so a crawler and a browser with no JavaScript read the
                  fare itself. `Hill` is a word, not a count, so it is left alone. */}
              {[
                fromRupees > 0
                  ? [<Counter key="f" to={fromRupees} prefix="₹" />, 'from']
                  : null,
                km ? [<Counter key="d" to={km} suffix=" km" />, measuredDistance ? 'distance' : 'estimated distance'] : null,
                roundtrip?.hill ? ['Hill', 'terrain'] : null,
              ]
                .filter(Boolean)
                .map((pair) => {
                  const [big, small] = pair as [React.ReactNode, string];
                  return (
                    <div key={small}>
                      <dt className="font-display text-stat">{big}</dt>
                      <dd className="mt-1.5 text-label font-medium uppercase text-white/55">
                        {small}
                      </dd>
                    </div>
                  );
                })}
            </dl>
          </div>

          {/* Both cities already filled in — the visitor arrived asking this exact question. */}
          {/* Inside the hero, not hanging below it: the hero clips what leaves it, and the
              card grew (trip lines, stops, the swap) until its button was cut off. */}
          <div className="rise rise-5 md:row-span-2">
            <BookingWidget defaultPickup={from} defaultDrop={to} />
          </div>
          {/* The two cities, by their landmarks (10 Oct 2026). One copy, placed by the grid:
              under the booking card on a phone, which has to stay on the first screen; under
              the text from md up, the card spanning both rows beside them. Small, and fetched
              only once the page has loaded (CityPhoto) — never the LCP. */}
          <RouteBanner
            pickup={pickup}
            drop={drop}
            className="rise rise-5 -mt-6 md:col-start-1 md:row-start-2 md:-mt-8"
          />
        </div>
      </section>

      <main className="mx-auto max-w-6xl 2xl:max-w-7xl px-5">
        <div className="pt-8">
          <OnThisPage />
        </div>
        <section className="reveal pt-12">
          <h2 className="font-display text-balance text-h2">
            Fares for this route
          </h2>
          <FareTable oneway={oneway} roundtrip={roundtrip} vehicles={allVehicles} />
          {/* What the fare works out at per kilometre. Every competitor quotes a per-km
              rate and no total; this page has the total, so it can show both and let the
              two be compared. */}
          {km && fromRupees > 0 ? (
            <p className="mt-6 max-w-measure text-pretty text-body text-hmc-secondary">
              At {rupees(fromRupees)} over {km} km, the lowest one-way fare on this route
              works out at about ₹{perKm(fromRupees, km)} a kilometre — with the driver and
              fuel in it, and 5% GST on top.
            </p>
          ) : null}
          <Included
            nightCharge={roundtrip?.nightCharge}
            airportSurcharge={oneway?.airportSurcharge}
            tollOnBill={!onDistance}
          />
          {roundtrip?.minKmPerDay ? (
            <p className="mt-8 max-w-measure text-pretty text-body text-hmc-secondary">
              Round trips are billed at a minimum of {roundtrip.minKmPerDay} km a day
              {roundtrip.billedKm ? `, and this route bills ${roundtrip.billedKm} km` : ''}. That
              floor is what lets a driver take a long return leg without pricing it as two
              separate journeys.
            </p>
          ) : null}
        </section>

        {/* The route's own variant pages (lib/route-variants.ts), linked where they exist —
            each is about one thing this page covers only in passing. */}
        {variantLinks.length > 0 ? (
          <nav aria-label={`More on ${A} to ${B}`} className="pt-10">
            <ul className="flex flex-wrap gap-2">
              {variantLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-flex min-h-11 items-center rounded-full border border-hmc-line bg-hmc-card px-4 text-small font-semibold hover:border-hmc-focus hover:text-hmc-link"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        {/* Jaipur Airport (21 Nov 2026): a trip from or to Jaipur can start or end at the
            terminal for the same fare — said where it matters, linked to its own page. */}
        {(pickup === 'JAIPUR' || drop === 'JAIPUR') && all.routes.some((r) => r.pickup === 'JAIPUR_AIRPORT') ? (
          <p className="mt-6 max-w-measure text-pretty text-body text-hmc-secondary">
            Airport pickup or drop available:{' '}
            <Link href="/jaipur-airport-taxi" className="font-semibold text-hmc-link">
              Jaipur Airport taxi
            </Link>
            {all.routes.some((r) => r.pickup === 'JAIPUR_AIRPORT' && r.drop === (pickup === 'JAIPUR' ? drop : pickup))
              ? ' — outstation from the terminal at this same fare.'
              : '.'}
          </p>
        ) : null}

        {/* Khatu Shyam ji (27 Nov 2026, owner's keyword file: "darshan", "same day", "family"):
            the round trip on this page IS the same-day return — no package is invented. */}
        {(pickup === 'KHATU_SHYAM_JI' || drop === 'KHATU_SHYAM_JI') && khatuRound ? (
          <p className="mt-6 max-w-measure text-pretty text-body text-hmc-secondary">
            Same-day darshan and back: the round trip on this page starts at {rupees(khatuRound.fare)} in a{' '}
            {khatuRound.label} for the whole day, the driver waiting while you visit.
          </p>
        ) : null}

        {/* Every route now, not only the seven with written areas: the city's own pickup note
            is the half of the page that belongs to where this trip starts. */}
        {content.pickupPlaces || content.pickupAreas || leaving ? (
          <PickupAreas
            A={A}
            B={B}
            areas={content.pickupAreas ?? leaving?.areas ?? []}
            places={content.pickupPlaces}
            // Said once: the "Delhi, Delhi Airport or Noida?" block below lists them with fares.
            ownRoutes={choice && listedRow?.fromRupees ? [] : ownRoutes}
            // 12 Dec 2026 (PLAN_GSC_FIX_12DEC C6a): the city's shared pickup note is the same on
            // every route out of the city, so — where the city has a page — the route page shows
            // its first sentence and links the whole note (the city page's #pickup), as L13 did
            // for the arrival note. A route with its own written pickup text keeps the full note.
            about={sharedPickupNote ? firstSentence(leaving!.about) : leaving?.about}
            aboutHref={sharedPickupNote ? `${cityPath(pickup)}#pickup` : undefined}
            points={leaving?.points}
          />
        ) : null}

        {choice && listedRow?.fromRupees ? (
          <section className="reveal pt-24">
            <h2 className="font-display text-balance text-h2">
              {choice.side === 'drop'
                ? `${listOf([B, ...choice.rows.map((r) => cityTitle(r.drop))], 'or')}?`
                : `Leaving from ${listOf([A, ...choice.rows.map((r) => cityTitle(r.pickup))], 'or')}?`}
            </h2>
            <p className="mt-5 max-w-measure text-pretty text-body text-hmc-secondary">
              {choice.side === 'drop'
                ? `Each is booked as its own route, with its own fare — book the one you are actually going to.`
                : `Each is booked as its own route, with its own fare — book the one you are actually leaving from.`}
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-3">
              {[listedRow, ...choice.rows].map((r) => (
                <li key={`${r.pickup}-${r.drop}`}>
                  <Link
                    href={routePath(r.pickup, r.drop)}
                    aria-current={r === listedRow ? 'page' : undefined}
                    className="row-lift block rounded-2xl border border-hmc-line bg-hmc-card px-5 py-4 aria-[current=page]:border-hmc-focus"
                  >
                    <span className="block text-body font-bold">
                      {cityTitle(r.pickup)} → {cityTitle(r.drop)}
                    </span>
                    <span className="mt-1 block text-small text-hmc-secondary">
                      from {rupees(r.fromRupees ?? 0)}
                      {r.distanceKm ? ` · ${r.distanceKm} km` : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {road ? (
          <section className="reveal pt-24">
            <h2 className="font-display text-balance text-h2">
              The road from {A} to {B}
            </h2>
            <p className="mt-5 max-w-measure text-pretty text-body text-hmc-secondary">
              Most trips take {road.highway}, through {listOf(road.via)}.
              {road.alternative ? ` Some drivers take ${road.alternative}.` : ''} The driver may
              take another way for traffic, or for where you are being dropped.
            </p>
            {road.onTheWay.length > 0 ? (
              <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {road.onTheWay.map((p) => (
                  <li
                    key={p.name}
                    className="rounded-2xl border border-hmc-line bg-hmc-card px-5 py-4"
                  >
                    <span className="block text-body font-bold">{p.name}</span>
                    <span className="mt-1 block text-small text-hmc-secondary">{p.note}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <Link
              href={road.href}
              className="mt-6 inline-flex min-h-11 items-center text-small font-bold text-hmc-link hover:underline"
            >
              {cityTitle(guide!.a)} to {cityTitle(guide!.b)} by road — the full guide
            </Link>
          </section>
        ) : null}

        <RouteInsights
          insights={insights}
          title={`${A} to ${B}, from our own trips`}
          labels={labelMap([...vehicles.intercity, ...vehicles.roundTripOnly])}
        />

        <RouteRoad
          A={A}
          B={B}
          km={km}
          driver={content.driver}
          arrival={arrival}
          arrivalNote={arrivalNote}
          // An airport is terminals, not neighbourhoods. Where the route's places are written
          // up (below), they say this one by one, so the one-line list is left out.
          dropAreas={drop.includes('AIRPORT') || content.dropPlaces ? [] : arriving?.areas}
          dropPoints={content.dropPlaces ? [] : arriving?.points}
        />

        <DropPlaces B={B} places={content.dropPlaces ?? []} />

        {/* The route's map (lib/route-map.ts) — the page's one picture, and a true one: the two
            cities where they are, the line between them. An <img> with a URL and alt text so
            image search can find it. */}
        {km ? (
          <figure className="reveal pt-24">
            {/* eslint-disable-next-line @next/next/no-img-element -- an SVG route of our own, already the size it is drawn at; nothing for the optimiser to do. */}
            <img
              src={`${routePath(pickup, drop)}/map.svg`}
              alt={`Map of the ${A} to ${B} taxi route — ${B} is ${km} km ${direction ? `${direction} of ` : 'from '}${A} by road`}
              width={640}
              height={400}
              loading="lazy"
              decoding="async"
              className="h-auto w-full max-w-2xl rounded-3xl border border-hmc-line"
            />
            <figcaption className="mt-3 max-w-2xl text-small text-hmc-secondary">
              {A} and {B} on the map. The dashed line joins the two cities; the road itself is{' '}
              {km} km, {drive} of driving.
            </figcaption>
          </figure>
        ) : null}

        {/* The route's card as a picture on the page (9 Oct 2026): the photo a search result
            can show beside ours, with the fare and the distance on it. Below the fold and lazy,
            so it is never the page's Largest Contentful Paint. */}
        {fromRupees > 0 ? (
          <figure className="reveal pt-16">
            {/* eslint-disable-next-line @next/next/no-img-element -- our own generated PNG, served at the size it is drawn. */}
            <img
              src={`${path}/opengraph-image/card`}
              alt={`${A} to ${B} cab — ${rupees(fromRupees)} one way${km ? `, ${km} km` : ''} — Hello My Cab`}
              width={1200}
              height={630}
              loading="lazy"
              decoding="async"
              className="h-auto w-full max-w-2xl rounded-3xl border border-hmc-line"
            />
          </figure>
        ) : null}

        <JourneyContext
          A={A}
          B={B}
          km={km}
          fromHere={all.routes.filter((r) => r.pickup === pickup)}
          // Three at most, Wave 1 routes first (27 Nov 2026): the full list made every route
          // into the same city read alike, and /routes already lists them all.
          intoThere={linkable
            .filter((r) => r.drop === drop && r.pickup !== pickup)
            .sort((x, y) => Number(isTier1Route(y.pickup, y.drop)) - Number(isTier1Route(x.pickup, x.drop)))
            .slice(0, 3)
            .map((r) => ({
              pickup: r.pickup,
              label: cityTitle(r.pickup),
              fromRupees: r.fromRupees,
              href: routePath(r.pickup, r.drop),
            }))}
          dropState={to?.state}
        />

        <AtTheOtherEnd
          B={B}
          // Only where the drop city has a page of its own to send them to.
          cityHref={withPages.has(drop) ? cityPath(drop) : undefined}
          packageFrom={packages[0]?.baseFareRupees}
          includedHours={packages[0]?.includedHours}
          includedKm={packages[0]?.includedKm}
          arrivingAtAirport={drop.includes('AIRPORT')}
          leavingFromAirport={pickup.includes('AIRPORT')}
        />

        <WhichVehicle oneway={oneway} vehicles={allVehicles} A={A} B={B} />

        <OneWayVsRound
          oneway={oneway}
          roundtrip={roundtrip}
          vehicles={allVehicles}
          A={A}
          B={B}
        />

        {multiDay.length > 1 ? <MultiDayRoundTrip A={A} B={B} byDays={multiDay} /> : null}

        {back ? (
          <ReverseRoute
            A={A}
            B={B}
            href={routePath(drop, pickup)}
            fromRupees={back.fromRupees ?? null}
            sameAsOutbound={back.fromRupees === all.routes.find((r) => r.pickup === pickup && r.drop === drop)?.fromRupees}
          />
        ) : null}

        {related.length > 0 ? (
          <section className="reveal section-gap">
            <h2 className="font-display text-balance text-h2">
              Other routes from {A}
            </h2>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <li key={r.drop}>
                  <Link
                    href={routePath(r.pickup, r.drop)}
                    className="row-lift group flex items-center justify-between rounded-2xl border border-hmc-line bg-hmc-card px-5 py-4"
                  >
                    <span className="font-medium">{cityTitle(r.drop)}</span>
                    <span className="flex items-baseline gap-2 text-small text-hmc-secondary">
                      ₹{r.fromRupees?.toLocaleString('en-IN')}
                      <Icon.arrow className="h-4 w-4 self-center transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <LiveRatingSummary
          of={{ pickup, drop }}
          title={`What travellers say about ${A} to ${B} cabs`}
          initial={reviews}
          live={ratingsLive}
          ratedBy={`who booked a ${A} to ${B} cab`}
        />

        <section className="reveal section-gap">
          <h2 className="font-display text-balance text-h2">
            {A} to {B}, answered
          </h2>
          <Faq items={faq} />
          {/* The rules that are the same on every route, in one place (20 Nov 2026). */}
          <p className="mt-6 text-small text-hmc-secondary">
            The advance, cancelling, the night charge, toll and parking, adding a stop and when
            to book are the same on every route:{' '}
            <Link href="/fares-explained#advance" className="font-semibold text-hmc-link underline-offset-2 hover:underline">
              advance
            </Link>
            ,{' '}
            <Link href="/fares-explained#cancelling" className="font-semibold text-hmc-link underline-offset-2 hover:underline">
              cancelling
            </Link>
            ,{' '}
            <Link href="/fares-explained#night" className="font-semibold text-hmc-link underline-offset-2 hover:underline">
              night charge
            </Link>
            ,{' '}
            <Link href="/fares-explained#tolls" className="font-semibold text-hmc-link underline-offset-2 hover:underline">
              toll and parking
            </Link>
            ,{' '}
            <Link href="/fares-explained#stops" className="font-semibold text-hmc-link underline-offset-2 hover:underline">
              stops
            </Link>{' '}
            and{' '}
            <Link href="/fares-explained#booking" className="font-semibold text-hmc-link underline-offset-2 hover:underline">
              when to book
            </Link>
            .
          </p>
        </section>
      </main>

      <Footer />
      <WhatsAppFab />
      <StickyBookBar from={fromRupees || null} onDistance={onDistance} title={`${A} → ${B}`} />
    </>
  );
}
