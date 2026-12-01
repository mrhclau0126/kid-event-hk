// Threads OAuth redirect URI: https://gokids-hk.com/api/threads-callback
// Swaps the code for a long-lived token and hands it to the admin page in the URL fragment
// (fragments never reach any server). Nothing is stored here.
const { SITE, REDIRECT_URI, appId, appSecret } = require('./_threads-shared');

function backToAdmin(res, params) {
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 302;
  res.setHeader('Location', `${SITE}/admin#${new URLSearchParams(params).toString()}`);
  res.end();
}

module.exports = async (req, res) => {
  const q = req.query || {};
  if (q.error) return backToAdmin(res, { threads_error: q.error_description || q.error, threads_state: q.state || '' });
  const code = String(q.code || '').replace(/#_$/, '');
  if (!code) return backToAdmin(res, { threads_error: 'missing code' });
  if (!appId() || !appSecret()) return backToAdmin(res, { threads_error: 'THREADS_APP_ID / THREADS_APP_SECRET not set on Vercel' });

  try {
    const form = new URLSearchParams({
      client_id: appId(),
      client_secret: appSecret(),
      grant_type: 'authorization_code',
      redirect_uri: REDIRECT_URI,
      code
    });
    const shortRes = await fetch('https://graph.threads.net/oauth/access_token', { method: 'POST', body: form });
    const short = await shortRes.json();
    if (!shortRes.ok || !short.access_token) {
      return backToAdmin(res, { threads_error: (short.error && short.error.message) || 'token exchange failed', threads_state: q.state || '' });
    }

    // Long-lived token (60 days) so the editor does not log in every hour; fall back to the short one.
    let token = short.access_token;
    let expiresIn = 3600;
    try {
      const longUrl = `https://graph.threads.net/access_token?grant_type=th_exchange_token&client_secret=${encodeURIComponent(appSecret())}&access_token=${encodeURIComponent(token)}`;
      const longRes = await fetch(longUrl);
      const long = await longRes.json();
      if (longRes.ok && long.access_token) {
        token = long.access_token;
        expiresIn = long.expires_in || expiresIn;
      }
    } catch (_) {}

    return backToAdmin(res, { threads_token: token, threads_expires: String(expiresIn), threads_state: q.state || '' });
  } catch (err) {
    return backToAdmin(res, { threads_error: String((err && err.message) || err) });
  }
};
