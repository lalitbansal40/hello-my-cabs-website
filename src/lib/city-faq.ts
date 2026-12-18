import type { LocalPackage, RouteSummary } from './api';
import { cityTitle } from './slug';
import { rupees } from './seo';

/**
 * The questions a city page answers, built from that city's own figures.
 *
 * The old set was four questions whose answers did not change from city to city — the same
 * "choose where you are going, pick a vehicle" on all ten pages. Every answer here carries
 * numbers that belong to this city: its cheapest route and the distance to it, its longest,
 * what it costs to come the other way, the hourly packages, the states its routes reach.
 *
 * The same rules as the route questions: an answer is only given where it is true of this
 * city, and a policy is only stated the way the policy is printed elsewhere on the site —
 * tolls, parking and state tax paid as they arise, a night allowance after 10 pm.
 */

type Q = { q: string; a: string };

export function buildCityFaq({
  label,
  state,
  fromHere,
  toHere,
  packages,
  stateOf,
  airport,
  queries = [],
}: {
  label: string;
  state?: string | null;
  fromHere: RouteSummary[];
  toHere: RouteSummary[];
  packages: LocalPackage[];
  /** City key → state name, for "do you go outside the state". */
  stateOf: (key: string) => string | undefined;
  airport: boolean;
  /** What people type about taxis in this city (content/queries.json). */
  queries?: string[];
}): Q[] {
  const out: Q[] = [];
  const A = label;

  const allPriced = fromHere.filter((r) => typeof r.fromRupees === 'number' && r.fromRupees > 0);
  // "Published fare" and "fixed fare" are said of the fixed-table routes only; the routes
  // priced on distance count towards how far we go, not towards what is published.
  const priced = allPriced.filter((r) => r.fixed);
  const cheapest = [...priced].sort((x, y) => (x.fromRupees ?? 0) - (y.fromRupees ?? 0))[0];
  const withKm = allPriced.filter((r) => typeof r.distanceKm === 'number');
  const longest = [...withKm].sort((x, y) => (y.distanceKm ?? 0) - (x.distanceKm ?? 0))[0];
  const inbound = toHere
    .filter((r) => r.fixed && typeof r.fromRupees === 'number' && r.fromRupees > 0)
    .sort((x, y) => (x.fromRupees ?? 0) - (y.fromRupees ?? 0))[0];

  // ── What does it cost ──────────────────────────────────────────────────────
  if (cheapest) {
    out.push({
      q: airport ? `How much is a taxi from ${A}?` : `How much is a cab from ${A}?`,
      a: `The lowest published fare out of ${A} is ${rupees(cheapest.fromRupees ?? 0)}, for ${cityTitle(
        cheapest.drop,
      )}${cheapest.distanceKm ? ` — ${cheapest.distanceKm} km away` : ''}, one way in the smallest car. Every route here is priced for the whole journey with the driver and fuel in it, plus 5% GST; toll, parking and state tax are paid as they arise.`,
    });
  }

  if (priced.length > 0) {
    const named = [...priced]
      .sort((x, y) => (x.distanceKm ?? 0) - (y.distanceKm ?? 0))
      .slice(0, 3)
      .map((r) => `${cityTitle(r.drop)} (${rupees(r.fromRupees ?? 0)})`);
    out.push({
      q: `Which routes from ${A} have a fixed fare?`,
      a: `${priced.length} routes out of ${A} carry a fare published on this site, among them ${named.join(
        ', ',
      )}. The number shown is the number you pay for the journey — it does not move with the hour or the traffic.`,
    });
  }

  if (longest) {
    out.push({
      q: `How far can I go from ${A}?`,
      a: `The longest run we price from ${A} is ${cityTitle(longest.drop)}, ${longest.distanceKm} km, from ${rupees(
        longest.fromRupees ?? 0,
      )} one way. Beyond the published routes, other journeys are quoted on distance when you ask for them.`,
    });
  }

  if (inbound) {
    out.push({
      q: airport ? `What does a taxi to ${A} cost?` : `What does a cab to ${A} cost?`,
      a: `Coming the other way, the lowest published fare into ${A} is ${rupees(
        inbound.fromRupees ?? 0,
      )}, from ${cityTitle(inbound.pickup)}. A journey and its reverse are priced separately, so the two are not always the same figure.`,
    });
  }

  // ── By the hour ────────────────────────────────────────────────────────────
  const byPrice = [...packages].sort((x, y) => x.baseFareRupees - y.baseFareRupees);
  const small = byPrice[0];
  const large = byPrice[byPrice.length - 1];
  // A city page shows the packages in its own section ("Hourly and full-day taxi in …"); the
  // question repeated it word for word (18 Dec 2026). Asked only for an airport now.
  if (small && airport) {
    const ten = small.examples.find((e) => e.hours === 10)?.fareRupees;
    out.push({
      q: airport
        ? `Can I hire a car by the hour from ${A}?`
        : `Can I hire a car by the hour in ${A}?`,
      a: `Yes. The package is ${small.includedHours} hours and ${small.includedKm} km, from ${rupees(
        small.baseFareRupees,
      )} in a ${small.label.toLowerCase()}${
        large && large !== small
          ? ` up to ${rupees(large.baseFareRupees)} in ${/^[aeiou]/i.test(large.label) ? 'an' : 'a'} ${large.label}`
          : ''
      }. Each extra hour is ${rupees(small.extraPerHour)} in the smallest car${
        ten ? `, so ten hours comes to ${rupees(ten)}` : ''
      }. ${airport ? 'Useful when a meeting or a family visit starts straight from the flight.' : 'It is what a day of local sightseeing is usually booked as — or a wedding, or errands across the city.'}`,
    });
  }

  // ── Where to ───────────────────────────────────────────────────────────────
  const states = [
    ...new Set(fromHere.map((r) => stateOf(r.drop)).filter((s): s is string => Boolean(s))),
  ];
  const elsewhere = states.filter((s) => s !== state);
  if (state && elsewhere.length > 0) {
    out.push({
      q: `Do cabs from ${A} go outside ${state}?`,
      a: `Yes — routes from ${A} run into ${elsewhere.join(', ')}. Crossing a state border adds that state's entry tax, which is paid at the border as it arises rather than being built into the fare.`,
    });
  }

  // ── Airport only ───────────────────────────────────────────────────────────
  if (airport) {
    out.push({
      q: 'Which terminal will the driver come to?',
      a: 'The one you give us. Terminals are far enough apart that the wrong one costs real time, and airlines move between them — check the terminal on your ticket and send it with the flight number when you book.',
    });
    out.push({
      q: 'What if my flight is late?',
      a: 'Tell us as soon as you know. A pickup is planned around when you land, so the driver needs to hear if that moves.',
    });
    out.push({
      q: 'Is airport parking included?',
      a: 'No. Airport parking is paid as it arises, the same as tolls — it belongs to the airport rather than to the fare.',
    });
  }

  // ── What people searching this city ask (content/queries.json, 7 Oct 2026) ──
  const asked = (re: RegExp) => queries.some((s) => re.test(s.toLowerCase()));
  const smallest = [...packages].sort((x, y) => x.baseFareRupees - y.baseFareRupees)[0];
  if (!airport && smallest && asked(/local|sightseeing|city taxi|tour/)) {
    out.push({
      q: `Can I hire a taxi in ${A} for local sightseeing?`,
      a: `Yes — by the hour. ${smallest.label}: ${smallest.includedHours} hours and ${smallest.includedKm} km for ${rupees(
        smallest.baseFareRupees,
      )}, then ₹${smallest.extraPerHour} for each extra hour. The car and driver go where you want in ${A} for that time.`,
    });
  }
  if (!airport && asked(/airport|railway|station|junction/)) {
    out.push({
      q: `Can I get a taxi from the ${A} railway station or airport?`,
      a: `Yes. Book with the station or the airport as the pickup and add the train or flight number, so the pickup is planned around the arrival. Parking there is paid as it arises.`,
    });
  }

  // ── Booking ────────────────────────────────────────────────────────────────
  // 18 Dec 2026 (PLAN_INDEXING_18DEC.md): "Which vehicles can I book", "Is there a night
  // charge", "How early should I book" and "Do I have to pay when I book?" had the same
  // answer on every city page — four of a city's twelve questions, word for word the same on
  // all seven. The rules live once on /fares-explained, linked under the questions (as the
  // route pages have done since 20 Nov 2026); the fleet is the page's own "The fleet in …"
  // list. An airport keeps its booking question: its answer is about flights.
  if (airport) {
    out.push({
      q: `How early should I book an airport taxi?`,
      a: 'As soon as the flight is booked. For a departure, work back from the check-in time and allow for the queue at the terminal door; for an arrival, book before you fly so the pickup is planned around the landing.',
    });
  }

  return out;
}
