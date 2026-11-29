// Relay an event photo so the app can attach it when sharing.
// Many organiser sites do not allow cross-origin downloads, so the browser cannot fetch
// the image itself. Only image URLs that appear in the published event data are relayed.
const data = require('../events-data.json');

const ALLOWED = new Set();
for (const ev of data.events || []) {
  for (const u of [ev.imageUrl, ...(ev.imageGallery || [])]) {
    if (typeof u === 'string' && u.startsWith('https://')) ALLOWED.add(u);
  }
}

const MAX_BYTES = 8 * 1024 * 1024;

module.exports = async (req, res) => {
  const target = typeof req.query.u === 'string' ? req.query.u : '';
  if (!ALLOWED.has(target)) {
    res.status(404).send('not an event photo');
    return;
  }
  try {
    const upstream = await fetch(target, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; GOKIDSHK-share/1.0)' },
      signal: AbortSignal.timeout(8000)
    });
    const type = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !type.startsWith('image/')) {
      res.status(502).send('photo unavailable');
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length > MAX_BYTES) {
      res.status(413).send('photo too large');
      return;
    }
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    res.status(200).send(buf);
  } catch (_) {
    res.status(502).send('photo unavailable');
  }
};
