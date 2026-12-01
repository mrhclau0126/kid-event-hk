// Shared bits for the Threads API endpoints. Secrets come from Vercel env vars:
// THREADS_APP_ID and THREADS_APP_SECRET (Meta app > Use cases > Threads API > Settings).
const crypto = require('crypto');

const SITE = 'https://gokids-hk.com';
const REDIRECT_URI = `${SITE}/api/threads-callback`;
const SCOPES = ['threads_basic', 'threads_keyword_search'];

function appId() {
  return process.env.THREADS_APP_ID || '';
}

function appSecret() {
  return process.env.THREADS_APP_SECRET || '';
}

// Meta posts signed_request to the deauthorize and data deletion callbacks.
function parseSignedRequest(signed) {
  const secret = appSecret();
  if (!signed || !secret) return null;
  const [sig, payload] = String(signed).split('.', 2);
  if (!sig || !payload) return null;
  const b64 = (s) => s.replace(/-/g, '+').replace(/_/g, '/');
  const expected = crypto.createHmac('sha256', secret).update(payload).digest();
  const given = Buffer.from(b64(sig), 'base64');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    return JSON.parse(Buffer.from(b64(payload), 'base64').toString('utf8'));
  } catch (_) {
    return null;
  }
}

async function readForm(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return Object.fromEntries(new URLSearchParams(req.body));
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString('utf8')));
}

module.exports = { SITE, REDIRECT_URI, SCOPES, appId, appSecret, parseSignedRequest, readForm };
