// Google reviews for the website, via the Google Places API (New).
//   GET -> { available: false }  when no API key is configured or Google fails
//          { available: true, rating, count, mapsUrl, reviews: [...] } otherwise
//
// Environment (set in Vercel -> Project Settings -> Environment Variables):
//   GOOGLE_PLACES_API_KEY  server-side key, restricted to the Places API (New)
//   GOOGLE_PLACE_ID        optional; if missing we look the business up by name
//                          once and log the ID so it can be added here.
//
// Google's rules for showing this data: reviews are shown as Google returns
// them (order and text unchanged), with each author's name/photo linking to
// their profile, and a Google Maps credit. Review content isn't stored on our
// side -- it's fetched fresh from Google.
const PLACES = "https://places.googleapis.com/v1";
const SEARCH_QUERY = "Your Dream Builders, Ranny Perunad, Kerala";

let resolvedPlaceId = null; // reused while this serverless instance stays warm

async function findPlaceId(key) {
  if (process.env.GOOGLE_PLACE_ID) return process.env.GOOGLE_PLACE_ID;
  if (resolvedPlaceId) return resolvedPlaceId;
  const res = await fetch(`${PLACES}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.id,places.displayName",
    },
    body: JSON.stringify({ textQuery: SEARCH_QUERY }),
  });
  if (!res.ok) throw new Error(`Places search failed (${res.status})`);
  const data = await res.json();
  const match = (data.places || []).find((p) => /your dream/i.test(p.displayName?.text || ""));
  if (!match) throw new Error("Business not found on Google Places");
  resolvedPlaceId = match.id;
  console.log(`[reviews] Found Google place ID ${match.id} -- set GOOGLE_PLACE_ID to skip this lookup.`);
  return match.id;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  // Nothing from Google is stored, so don't let browsers/CDN keep it either.
  res.setHeader("Cache-Control", "no-store");

  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    res.status(200).json({ available: false });
    return;
  }

  try {
    const placeId = await findPlaceId(key);
    const gRes = await fetch(`${PLACES}/places/${encodeURIComponent(placeId)}?languageCode=en`, {
      headers: {
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri",
      },
    });
    if (!gRes.ok) throw new Error(`Place details failed (${gRes.status})`);
    const place = await gRes.json();

    const reviews = (place.reviews || [])
      .filter((r) => r.text?.text || r.originalText?.text)
      .map((r) => ({
        author: r.authorAttribution?.displayName || "Google user",
        authorUrl: r.authorAttribution?.uri || null,
        authorPhoto: r.authorAttribution?.photoUri || null,
        rating: r.rating ?? null,
        text: r.text?.text || r.originalText?.text,
        when: r.relativePublishTimeDescription || "",
        url: r.googleMapsUri || null,
      }));

    res.status(200).json({
      available: true,
      rating: place.rating ?? null,
      count: place.userRatingCount ?? 0,
      mapsUrl: place.googleMapsUri || null,
      reviews,
    });
  } catch (err) {
    console.error("[reviews]", err instanceof Error ? err.message : err);
    res.status(200).json({ available: false });
  }
}
