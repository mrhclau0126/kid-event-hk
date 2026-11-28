#!/usr/bin/env node
/**
 * Save the cover image of an organizer's own Facebook event or Instagram post
 * for events that have no reviewed official photo yet.
 * Facebook and Instagram image links expire, so the image is stored locally in
 * official-photos/ and the post stays recorded as its source.
 *
 * Usage: node fetch-social-images.mjs [--dry-run]
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const registryPath = here('./events-images.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const data = JSON.parse(fs.readFileSync(here('./events-data.json'), 'utf8'));
const dryRun = process.argv.includes('--dry-run');

// Roundup and media accounts repost collages rather than the organizer's own artwork.
const AGGREGATORS = new Set(['playwhathk']);
const CRAWLER_UA = 'facebookexternalhit/1.1';

function socialPost(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  if (host === 'facebook.com' && /^\/events\/\d+/.test(u.pathname)) return u.href;
  const ig = host === 'instagram.com' && u.pathname.match(/^\/([^/]+)\/(p|reel)\/[^/]+/);
  if (ig && !AGGREGATORS.has(ig[1].toLowerCase())) return u.href;
  return null;
}

function decodeEntities(value) {
  return value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'");
}

async function ogImage(postUrl) {
  const res = await fetch(postUrl, { headers: { 'user-agent': CRAWLER_UA }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('post returned HTTP ' + res.status);
  const html = await res.text();
  const m = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) || html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/);
  if (!m) throw new Error('post has no og:image');
  return decodeEntities(m[1]);
}

async function download(imageUrl) {
  const res = await fetch(imageUrl, { headers: { 'user-agent': CRAWLER_UA }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('image returned HTTP ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (!isJpeg) throw new Error('image is not a JPEG (' + res.headers.get('content-type') + ')');
  if (buf.length < 8000) throw new Error('image is too small to be a poster');
  return buf;
}

// Manual pairs found on an organizer's own IG page: --add <eventId> <postUrl> (repeatable)
const manual = new Map();
process.argv.forEach((arg, i, all) => {
  if (arg === '--add') manual.set(all[i + 1], all[i + 2]);
});
for (const [id] of manual) if (!data.events.some((ev) => ev.id === id)) console.error('unknown event id: ' + id);

let added = 0;
for (const ev of data.events) {
  if (registry[ev.id] && !manual.has(ev.id)) continue;
  const posts = manual.has(ev.id)
    ? [socialPost(manual.get(ev.id)) || manual.get(ev.id)]
    : [...new Set((ev.links || []).map((l) => socialPost(l.url)).filter(Boolean))]
        // Reel previews carry a play-button overlay, so try photo posts first.
        .sort((a, b) => Number(a.includes('/reel/')) - Number(b.includes('/reel/')));
  for (const post of posts) {
    try {
      const buf = await download(await ogImage(post));
      const file = 'social-' + crypto.createHash('sha1').update(ev.id).digest('hex').slice(0, 12) + '.jpg';
      if (!dryRun) {
        fs.mkdirSync(here('./official-photos/'), { recursive: true });
        fs.writeFileSync(here('./official-photos/' + file), buf);
        registry[ev.id] = { url: './official-photos/' + file, source: post, kind: 'official-event', via: 'social-post' };
      }
      console.log('saved ' + ev.id + ' <- ' + post + ' (' + buf.length + ' bytes)');
      added++;
      break;
    } catch (error) {
      console.error('skip ' + ev.id + ' <- ' + post + ': ' + error.message);
    }
  }
}

if (!dryRun && added) fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');
console.log('Added ' + added + ' social post photo(s).');
