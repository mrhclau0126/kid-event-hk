#!/usr/bin/env node
/**
 * Fill the "gallery" list in events-images.json with the other photos of an
 * organizer's Instagram carousel post, so the event page can show them all.
 * Slides are saved locally because Instagram image links expire.
 *
 * Usage:
 *   node fetch-gallery.mjs                      # every event whose photo source is an IG post
 *   node fetch-gallery.mjs --post <id> <url>    # read the carousel of another post for <id>
 *   node fetch-gallery.mjs --add <id> <imageUrl> # append one reviewed photo (saved locally)
 *   --dry-run                                   # list what would be saved
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const registryPath = here('./events-images.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const dryRun = process.argv.includes('--dry-run');
// A full desktop UA gets a page without carousel data; this short one gets it.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130';
const MAX_PHOTOS = 8;

function shortcode(url) {
  const m = String(url).match(/instagram\.com\/(?:[^/]+\/)?(?:p|reel)\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}


async function carouselSlides(code) {
  const res = await fetch('https://www.instagram.com/p/' + code + '/embed/captioned/', {
    headers: { 'user-agent': UA },
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) throw new Error('embed returned HTTP ' + res.status);
  const text = await res.text();
  const at = text.indexOf('edge_sidecar_to_children');
  if (at < 0) return [];
  // The carousel JSON is escaped several times over; URLs never contain backslashes, so strip them.
  const urls = [...text.slice(at, at + 400000).matchAll(/display_url[\\"]+:[\\"]+(https:[^"]+?)\\*"/g)].map((m) =>
    m[1].replace(/\\+u0026/g, '&').replace(/\\/g, '')
  );
  return [...new Set(urls)];
}

async function download(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('image returned HTTP ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) throw new Error('image is not a JPEG');
  return buf;
}

function localName(id, buf) {
  const hash = crypto.createHash('sha1').update(id).digest('hex').slice(0, 12);
  const part = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
  return './official-photos/gallery-' + hash + '-' + part + '.jpg';
}

function save(id, buf) {
  const url = localName(id, buf);
  if (!dryRun) fs.writeFileSync(here(url), buf);
  return url;
}

function sameImage(buf, url) {
  if (!url.startsWith('./')) return false;
  try {
    return Buffer.compare(fs.readFileSync(here(url)), buf) === 0;
  } catch {
    return false;
  }
}

async function fillFromPost(id, postUrl) {
  const entry = registry[id];
  if (!entry) throw new Error('no photo entry for ' + id);
  const code = shortcode(postUrl);
  if (!code) throw new Error('not an Instagram post: ' + postUrl);
  const slides = await carouselSlides(code);
  if (slides.length < 2) return 0;
  const gallery = [...(entry.gallery || [])];
  let rest = slides;
  // The saved cover is Instagram's square crop of slide 1, so use the full slide as the cover instead.
  if (entry.via === 'social-post' && shortcode(entry.source) === code && entry.url.startsWith('./official-photos/social-')) {
    const buf = await download(slides[0]);
    if (!dryRun) fs.writeFileSync(here(entry.url), buf);
    rest = slides.slice(1);
  }
  for (const slide of rest) {
    if (gallery.length + 1 >= MAX_PHOTOS) break;
    const buf = await download(slide);
    if (sameImage(buf, entry.url)) continue;
    const url = save(id, buf);
    if (!gallery.includes(url)) gallery.push(url);
  }
  const added = gallery.length - (entry.gallery || []).length;
  if (added > 0) entry.gallery = gallery;
  return added;
}

const args = process.argv.slice(2);
let total = 0;

if (args.includes('--add') || args.includes('--post')) {
  for (let i = 0; i < args.length; i++) {
    const [flag, id, url] = [args[i], args[i + 1], args[i + 2]];
    if (flag !== '--add' && flag !== '--post') continue;
    i += 2;
    try {
      if (!registry[id]) throw new Error('no photo entry for ' + id);
      if (flag === '--post') {
        const n = await fillFromPost(id, url);
        console.log('gallery ' + id + ' +' + n + ' from ' + url);
        total += n;
      } else {
        const local = url.startsWith('https://') ? save(id, await download(url)) : url;
        const gallery = registry[id].gallery || [];
        if (!gallery.includes(local)) registry[id].gallery = [...gallery, local];
        console.log('gallery ' + id + ' +1 ' + local);
        total++;
      }
    } catch (error) {
      console.error('skip ' + id + ': ' + error.message);
    }
  }
} else {
  for (const [id, entry] of Object.entries(registry)) {
    if (entry.gallery?.length || !shortcode(entry.source)) continue;
    try {
      const n = await fillFromPost(id, entry.source);
      if (n) console.log('gallery ' + id + ' +' + n);
      total += n;
    } catch (error) {
      console.error('skip ' + id + ': ' + error.message);
    }
  }
}

if (!dryRun && total) fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');
console.log('Added ' + total + ' gallery photo(s).');
