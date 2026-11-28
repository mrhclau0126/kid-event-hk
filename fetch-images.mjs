#!/usr/bin/env node
/**
 * Verify the reviewed image and event page pairs in events-images.json.
 * Add a pair only after checking the organizer's page and the image itself.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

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
    const page = await fetch(source, { signal: AbortSignal.timeout(12000) });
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

    const response = await fetch(image, { signal: AbortSignal.timeout(10000) });
    const isImage = response.headers.get('content-type')?.startsWith('image/');
    await response.body?.cancel();
    if (!response.ok || !isImage) throw new Error('image is unavailable (HTTP ' + response.status + ')');
    return true;
  } catch (error) {
    console.error(id + ': ' + error.message);
    return false;
  }
}

const results = await Promise.all(Object.entries(registry).map(([id, photo]) => verify(id, photo)));
const verified = results.filter(Boolean).length;
console.log('Verified ' + verified + ' of ' + results.length + ' reviewed official event photos.');
if (verified !== results.length) process.exitCode = 1;
