// Small pass-through for the admin page: profile check and public keyword search.
// The token comes in the Authorization header and is used for this one call only; nothing is stored or logged.
const ALLOWED_TYPES = new Set(['TOP', 'RECENT']);
const FIELDS = 'id,text,media_type,media_url,permalink,timestamp,username';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'missing token' });

  const q = req.query || {};
  let url;
  if (q.me === '1') {
    url = 'https://graph.threads.net/v1.0/me?fields=id,username,threads_profile_picture_url';
  } else {
    const keyword = String(q.q || '').trim().slice(0, 100);
    if (!keyword) return res.status(400).json({ error: 'missing keyword' });
    const type = ALLOWED_TYPES.has(String(q.type)) ? String(q.type) : 'TOP';
    const params = new URLSearchParams({ q: keyword, search_type: type, fields: FIELDS, limit: '25' });
    url = `https://graph.threads.net/v1.0/keyword_search?${params.toString()}`;
  }

  try {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const body = await r.json();
    return res.status(r.status).json(body);
  } catch (err) {
    return res.status(502).json({ error: String((err && err.message) || err) });
  }
};
