#!/usr/bin/env node
/**
 * Optional Google Places API (New) updater for places-data.json.
 * Refreshes live Google rating, userRatingCount, and direct Google Maps URI
 * (where parents can also view Google's real-time Popular Times crowd graph).
 *
 * Requires GOOGLE_PLACES_API_KEY in .env or environment.
 * Usage: node scripts/enrich-places-google.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'places-data.json');
const ENV_PATH = path.join(ROOT, '.env');

if (fs.existsSync(ENV_PATH)) {
  for (const line of fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const API_KEY = process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
if (!API_KEY) {
  console.error('Missing GOOGLE_PLACES_API_KEY in .env (skipping live API sync).');
  process.exit(1);
}

async function fetchGooglePlace(place) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': API_KEY,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.rating,places.userRatingCount,places.googleMapsUri'
    },
    body: JSON.stringify({
      textQuery: `${place.nameEn || place.name} Hong Kong`,
      languageCode: 'zh-HK',
      locationBias: {
        circle: {
          center: { latitude: place.lat, longitude: place.lng },
          radius: 1500
        }
      },
      maxResultCount: 1
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.places && data.places[0]) || null;
}

async function main() {
  const payload = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  let updated = 0;
  for (const p of payload.places || []) {
    try {
      const g = await fetchGooglePlace(p);
      if (!g) continue;
      if (typeof g.rating === 'number') p.googleRating = Number(g.rating.toFixed(1));
      if (typeof g.userRatingCount === 'number') p.googleReviews = g.userRatingCount;
      if (g.googleMapsUri) p.googleMapsUri = g.googleMapsUri;
      updated++;
    } catch (err) {
      console.warn(`[skip] ${p.id}: ${err.message}`);
    }
  }
  payload.googleSyncedAt = new Date().toISOString();
  fs.writeFileSync(DATA_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Updated ${updated}/${payload.places.length} places from Google Places API.`);
}

main();
