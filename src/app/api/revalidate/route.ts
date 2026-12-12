import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { CACHE_TAG } from '@/lib/api';

/**
 * Purge everything read from the backend.
 *
 * Call this after a backend deploy. Prices are cached for a day, which is right for
 * values that barely move — but a deploy can change the SHAPE of a response, and without
 * this the site would serve the old shape until the cache aged out on its own.
 *
 * Guarded by a shared secret: an open purge endpoint is a way to make every visitor's
 * next request hit the database.
 *
 * ⚠️ ON AMPLIFY THIS DOES NOTHING. Amplify Hosting supports time-based ISR but not
 * on-demand ISR, so this returns ok and purges no cache. There is no error to notice —
 * which is the danger, because a deploy script calling it would appear to succeed.
 *
 * The 24-hour `revalidate` on each page does not refresh prices there either: on 12 Dec 2026
 * the live pages still served the pre-8 Dec fares of the 28 Nov deploy, 4 days after the 8 Dec
 * fare change, and only pages first rendered after 8 Dec were right
 * (docs/seo/PLAN_GSC_FIX_12DEC.md F2).
 * A backend price change reaches the site with a BUILD — the daily rebuild
 * (.github/workflows/rebuild-daily.yml → Amplify incoming webhook, 03:00 IST, or "Run
 * workflow" by hand), checked by scripts/seo/price-drift.mjs.
 */
export async function POST(request: Request) {
  const secret = new URL(request.url).searchParams.get('secret');
  if (!process.env.REVALIDATE_SECRET || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ ok: false, error: { code: 'FORBIDDEN' } }, { status: 403 });
  }
  // Next 16 wants the cache profile too. 'max' is the right one here: purge it
  // outright rather than shortening its life.
  revalidateTag(CACHE_TAG, 'max');
  return NextResponse.json({ ok: true, data: { purged: CACHE_TAG } });
}
