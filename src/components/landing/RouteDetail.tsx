import Link from 'next/link';
import type { OnewayFare, RoundtripFare, Vehicle } from '@/lib/api';
import { rupees } from '@/lib/seo';
import { Icon } from '../site/Icons';
import { VehicleArt } from '../site/VehicleArt';

/**
 * The parts of a route page that are about THIS route.
 *
 * A route page and its reverse used to be 97% the same text — the same sentences with two
 * city names swapped — and two routes out of the same city were 76% alike. That is the
 * shape search engines call a doorway page, and it is also just a worse page: somebody
 * comparing Jaipur → Delhi with Jaipur → Agra learned nothing from the difference.
 *
 * Everything below is worked out from the fares and distances the page already fetches, so
 * it is different wherever the journey is different, and it is never invented. No block
 * renders without the numbers behind it.
 */

/** Effective rate, for the cheapest vehicle — the figure people actually compare on. */
export function perKm(rupeesTotal: number, km: number) {
  return Math.round((rupeesTotal / km) * 10) / 10;
}

/**
 * Which car, for how many people — answered with the price.
 *
 * The fare table lists eight vehicles by name. This is the question the table does not
 * answer: six of us are going, which car seats us, and what does that cost.
 */
export function WhichVehicle({
  oneway,
  vehicles,
  A,
  B,
}: {
  oneway: OnewayFare | null;
  vehicles: Vehicle[];
  A: string;
  B: string;
}) {
  if (!oneway) return null;

  const priced = vehicles
    .map((v) => {
      const row = oneway.vehicles.find((x) => x.key === v.key);
      const price = row ? (row.total ?? row.fare) : null;
      return price && v.seats ? { key: v.key, label: v.label, seats: v.seats, price } : null;
    })
    .filter((x): x is { key: string; label: string; seats: number; price: number } => x !== null)
    .sort((a, b) => a.seats - b.seats || a.price - b.price);

  if (priced.length === 0) return null;

  // The cheapest car for a family of five or six (27 Nov 2026).
  const family = priced.filter((v) => v.seats >= 6).sort((a, b) => a.price - b.price)[0];
  // Group sizes people actually travel in, and the cheapest car that seats them.
  const groups = [2, 4, 6, 12].flatMap((people) => {
    const fit = priced.filter((v) => v.seats >= people).sort((a, b) => a.price - b.price)[0];
    return fit ? [{ people, ...fit }] : [];
  });
  // One row per vehicle, not one per group size: a hatchback that wins at both 2 and 4
  // should be said once.
  const rows = groups.filter(
    (g, i) => i === 0 || g.label !== groups[i - 1].label || g.price !== groups[i - 1].price,
  );

  return (
    <section className="pt-24">
      <h2 className="font-display text-balance text-h2">Which cab for how many people</h2>
      <p className="mt-5 max-w-measure text-pretty text-body text-hmc-secondary">
        The cheapest vehicle that seats your family or group, {A} to {B}, one way.{' '}
        {/* "family" (owner's keyword file, 27 Nov 2026), with this route's own fare. */}
        {family ? `For a family of up to ${family.seats}: ${family.label} at ${rupees(family.price)}. ` : ''}
        <Link
          href="/guides/group-travel-which-vehicle"
          className="font-semibold text-hmc-heading hover:text-hmc-link"
        >
          Travelling as a group of 6 to 16
        </Link>
        .
      </p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {rows.map((g) => (
          <li
            key={`${g.people}-${g.label}`}
            className="flex items-center justify-between gap-4 rounded-2xl border border-hmc-line bg-hmc-card px-5 py-4"
          >
            <span className="flex min-w-0 items-center gap-3">
              <VehicleArt vehicleKey={g.key} label={g.label} className="h-8 w-20 shrink-0" photoSizes="5rem" />
              <span className="min-w-0">
                <span className="block text-body font-bold">
                  {g.people} {g.people === 1 ? 'person' : 'people'}
                </span>
                <span className="mt-0.5 block text-small text-hmc-secondary">
                  {g.label} · {g.seats} seats
                </span>
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="font-display block text-title font-black">{rupees(g.price)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * One way or round trip, in money, for this route.
 *
 * Every cab site says a round trip is "better value". Nobody shows the subtraction. Both
 * figures are on this page already; the only thing missing was doing the arithmetic in
 * front of the reader — and the answer is genuinely different on every route, because the
 * round-trip minimum per day bites differently over 131 km than over 807.
 */
export function OneWayVsRound({
  oneway,
  roundtrip,
  vehicles,
  A,
  B,
}: {
  oneway: OnewayFare | null;
  roundtrip: RoundtripFare | null;
  vehicles: Vehicle[];
  A: string;
  B: string;
}) {
  if (!oneway || !roundtrip) return null;

  // The same vehicle on both sides, or the comparison means nothing.
  const both = vehicles.flatMap((v) => {
    const ow = oneway.vehicles.find((x) => x.key === v.key);
    const rt = roundtrip.vehicles.find((x) => x.key === v.key);
    if (!ow || !rt) return [];
    const one = ow.total ?? ow.fare;
    if (!one || !rt.fare) return [];
    return [{ label: v.label, one, round: rt.fare }];
  });
  if (both.length === 0) return null;

  const pick = both.sort((a, b) => a.one - b.one)[0];
  const twoSingles = pick.one * 2;
  const diff = pick.round - twoSingles;

  return (
    <section className="pt-24">
      <h2 className="font-display text-balance text-h2">One way, or there and back?</h2>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {[
          [`${A} → ${B}`, rupees(pick.one), 'one way'],
          ['Both legs booked separately', rupees(twoSingles), 'two one-way fares'],
          ['Booked as a round trip', rupees(pick.round), 'one booking'],
        ].map(([label, figure, note]) => (
          <div key={label} className="rounded-2xl border border-hmc-line bg-hmc-card px-5 py-4">
            <p className="text-small text-hmc-secondary">{label}</p>
            <p className="font-display mt-1 text-title font-black">{figure}</p>
            <p className="mt-0.5 text-small text-hmc-label">{note}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 max-w-measure text-pretty text-body text-hmc-secondary">
        {diff === 0
          ? `In a ${pick.label}, the two come to the same figure on this route — book whichever suits the trip.`
          : diff < 0
            ? `In a ${pick.label}, the round trip is ${rupees(Math.abs(diff))} less than two separate one-way fares on this route, because the return leg is priced for the whole journey rather than as a fresh trip.`
            : `In a ${pick.label}, two separate one-way fares come to ${rupees(diff)} less than the round trip on this route — a round trip is billed on a daily minimum, and over ${roundtrip.distanceKm ?? ''} km that floor is the larger number. Book one way if you are not coming straight back.`}
      </p>
      <p className="mt-2 text-small">
        <Link
          href="/guides/one-way-or-round-trip"
          className="inline-flex min-h-11 items-center font-semibold text-hmc-heading hover:text-hmc-link"
        >
          One way or round trip — the figures on six routes
        </Link>
      </p>
    </section>
  );
}

/** "Coming back?" — the reverse journey, with its own price, which is often not the same. */
export function ReverseRoute({
  A,
  B,
  href,
  fromRupees,
  sameAsOutbound,
}: {
  A: string;
  B: string;
  href: string;
  fromRupees: number | null;
  sameAsOutbound: boolean;
}) {
  return (
    <section className="pt-24">
      <div className="rounded-[1.75rem] border border-hmc-line bg-hmc-soft px-6 py-7 sm:px-8">
        <h2 className="font-display text-balance text-h3">Going the other way?</h2>
        <p className="mt-3 max-w-measure text-pretty text-body text-hmc-secondary">
          {fromRupees
            ? sameAsOutbound
              ? `${B} to ${A} is priced the same, from ${rupees(fromRupees)} one way.`
              : `${B} to ${A} is a separate journey with its own price — from ${rupees(fromRupees)} one way.`
            : `${B} to ${A} is priced as its own journey.`}
        </p>
        <Link
          href={href}
          className="group mt-5 inline-flex min-h-11 items-center gap-2 text-body font-bold text-hmc-heading hover:text-hmc-link"
        >
          {B} to {A} fares
          <Icon.arrow className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}

/**
 * Where this journey sits among the others, and how to reach the drop city from anywhere
 * else we price.
 *
 * Both halves are genuinely different in each direction — the ranking is against the routes
 * out of THIS pickup city, and the list is of the routes INTO this drop city — which is the
 * point: a page and its reverse were 94% the same text after everything else was done,
 * because a symmetric route shares every fare table it has.
 */
export function JourneyContext({
  A,
  B,
  km,
  fromHere,
  intoThere,
  dropState,
}: {
  A: string;
  B: string;
  km?: number;
  /** Every route out of the pickup city, for the ranking. */
  fromHere: Array<{ drop: string; distanceKm: number | null; fromRupees: number | null }>;
  /** Routes that arrive in the drop city, from elsewhere. */
  intoThere: Array<{ pickup: string; label: string; fromRupees: number | null; href: string }>;
  dropState?: string | null;
}) {
  const ranked = fromHere
    .filter((r) => typeof r.distanceKm === 'number')
    .sort((x, y) => (y.distanceKm ?? 0) - (x.distanceKm ?? 0));
  const place = ranked.findIndex((r) => r.distanceKm === km) + 1;
  const ordinal = ['', 'longest', 'second-longest', 'third-longest', 'fourth-longest'][place] ?? '';

  if (ranked.length === 0 && intoThere.length === 0) return null;

  return (
    <section className="pt-24">
      <h2 className="font-display text-balance text-h2">
        {A} to {B}, in context
      </h2>
      {/* 12 Dec 2026 (PLAN_GSC_FIX_12DEC C6b): the ranking and the state only — the facts of
          this pair. The sentence after them ("other routes run into B too — useful if you are
          coming back a different way…") was the same on every route page. */}
      {(km && ordinal) || dropState ? (
        <p className="mt-5 max-w-measure text-pretty text-body text-hmc-secondary">
          {km && ordinal
            ? `Of the ${ranked.length} routes we price out of ${A}, this is the ${ordinal} at ${km} km.`
            : ''}
          {km && ordinal && dropState ? ' ' : ''}
          {dropState ? `${B} is in ${dropState}.` : ''}
        </p>
      ) : null}

      {intoThere.length > 0 ? (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {intoThere.map((r) => (
            <li key={r.pickup}>
              <Link
                href={r.href}
                className="group flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-hmc-line bg-hmc-card px-5 transition-colors hover:border-hmc-control/25"
              >
                <span className="text-body font-medium">
                  {r.label} → {B}
                </span>
                <span className="shrink-0 text-small text-hmc-secondary">
                  {r.fromRupees ? rupees(r.fromRupees) : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/**
 * Two things that depend on which end of the route you are arriving at, and are useful
 * rather than decorative: the car by the hour once you are there, and — where one end is an
 * airport — what a flight actually requires of the timing.
 */
export function AtTheOtherEnd({
  B,
  cityHref,
  packageFrom,
  includedHours,
  includedKm,
  arrivingAtAirport,
  leavingFromAirport,
}: {
  B: string;
  cityHref?: string;
  packageFrom?: number;
  includedHours?: number;
  includedKm?: number;
  arrivingAtAirport: boolean;
  leavingFromAirport: boolean;
}) {
  if (!packageFrom && !arrivingAtAirport && !leavingFromAirport) return null;

  return (
    <section className="pt-24">
      <h2 className="font-display text-balance text-h2">Once you are in {B}</h2>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {packageFrom && includedHours && includedKm ? (
          <div className="rounded-2xl border border-hmc-line bg-hmc-card px-5 py-5">
            <p className="text-label font-bold uppercase text-hmc-label">Keep the car</p>
            {/* One sentence (12 Dec 2026, PLAN_GSC_FIX_12DEC C6c): the full hourly text lives on
                the city page's #hourly section, linked below — here it was the same paragraph on
                every route page. */}
            <p className="mt-2 max-w-measure text-pretty text-body text-hmc-secondary">
              A car in {B} by the hour: {includedHours} hours and {includedKm} km from{' '}
              {rupees(packageFrom)}, with the driver.
            </p>
            {cityHref ? (
              <Link
                href={`${cityHref}#hourly`}
                className="mt-4 inline-flex min-h-11 items-center gap-2 text-body font-bold text-hmc-heading hover:text-hmc-link"
              >
                Hourly hire in {B}
                <Icon.arrow className="h-4 w-4" />
              </Link>
            ) : null}
          </div>
        ) : null}

        {arrivingAtAirport ? (
          <div className="rounded-2xl border border-hmc-line bg-hmc-card px-5 py-5">
            <p className="text-label font-bold uppercase text-hmc-label">Catching a flight</p>
            <p className="mt-2 max-w-measure text-pretty text-body text-hmc-secondary">
              Give us the flight number and the terminal when you book, and leave more room than the
              driving time suggests — the queue at the terminal door comes before check-in, not
              after it. Airport parking, like tolls, is paid as it arises.
            </p>
          </div>
        ) : null}

        {leavingFromAirport ? (
          <div className="rounded-2xl border border-hmc-line bg-hmc-card px-5 py-5">
            <p className="text-label font-bold uppercase text-hmc-label">Being picked up</p>
            <p className="mt-2 max-w-measure text-pretty text-body text-hmc-secondary">
              Send the flight number and terminal with the booking, and tell us if the flight is
              running late — a pickup is planned around when you land, and the driver needs to know
              if that moves.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
