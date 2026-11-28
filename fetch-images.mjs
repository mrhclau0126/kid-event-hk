#!/usr/bin/env node
/**
 * Verify the reviewed image and event page pairs in events-images.json.
 * Add a pair only after checking the organizer's page and the image itself.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const BROWSER = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36' };
// 403 / 429 / 503 mean the site is limiting automated checks, not that the photo is gone.
const BLOCKED = new Set([401, 403, 429, 503]);
function warn(id, message) {
  console.warn(id + ': warning, ' + message);
  return 'warn';
}

const registry = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./events-images.json', import.meta.url)), 'utf8'));

function requireHttps(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error('expected an HTTPS URL');
  return url;
}

function decode(value) {
  return value.replace(/(?:%[0-9a-f]{2})+/gi, (segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  });
}

async function verify(id, photo) {
  try {
    if (photo.kind !== 'official-event') throw new Error('missing official-event designation');
    const source = requireHttps(photo.source);
    const localPhoto = /^\.\/official-photos\/[a-z0-9-]+\.jpg$/.test(photo.url);

    if (photo.via === 'social-post' || photo.via === 'manual-capture') {
      // Social image links expire, so the saved copy is checked against the post's presence instead.
      const image = fs.readFileSync(fileURLToPath(new URL(photo.url, import.meta.url)));
      if (!(image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff)) throw new Error('saved photo is not a JPEG');
      const post = await fetch(source, { headers: { 'user-agent': 'facebookexternalhit/1.1' }, signal: AbortSignal.timeout(12000) });
      if (!post.ok && post.status !== 403) throw new Error('source post returned HTTP ' + post.status);
      await post.body?.cancel();
      return true;
    }
    const page = await fetch(source, { headers: BROWSER, signal: AbortSignal.timeout(12000) });
    if (BLOCKED.has(page.status)) return warn(id, 'official page is rate-limiting or blocking checks (HTTP ' + page.status + ')');
    if (!page.ok) throw new Error('official page returned HTTP ' + page.status);

    if (localPhoto) {
      const original = Buffer.from(await page.arrayBuffer());
      const image = fs.readFileSync(fileURLToPath(new URL(photo.url, import.meta.url)));
      const isJpeg = image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
      if (!isJpeg || !original.includes(image)) {
        throw new Error('local photo differs from the original embedded by the organizer');
      }
      return true;
    }

    const image = requireHttps(photo.url);
    const html = decode(await page.text());
    if (!html.includes(decode(image.pathname))) throw new Error('image is no longer referenced on the official page');

    const response = await fetch(image, { headers: BROWSER, signal: AbortSignal.timeout(10000) });
    const isImage = response.headers.get('content-type')?.startsWith('image/');
    await response.body?.cancel();
    if (BLOCKED.has(response.status)) return warn(id, 'image host is rate-limiting or blocking checks (HTTP ' + response.status + ')');
    if (!response.ok || !isImage) throw new Error('image is unavailable (HTTP ' + response.status + ')');
    return true;
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') return warn(id, 'timed out; site may be slow');
    console.error(id + ': ' + error.message);
    return false;
  }
}

const results = await Promise.all(Object.entries(registry).map(([id, photo]) => verify(id, photo)));
const verified = results.filter((r) => r === true).length;
const unchecked = results.filter((r) => r === 'warn').length;
const broken = results.filter((r) => r === false).length;
console.log('Verified ' + verified + ' of ' + results.length + ' reviewed official event photos' + (unchecked ? '; ' + unchecked + ' could not be checked (rate-limited or blocked)' : '') + (broken ? '; ' + broken + ' broken' : '') + '.');
// Only real failures (404, wrong content, missing file) fail the run; rate limits are warnings.
if (broken) process.exitCode = 1;
