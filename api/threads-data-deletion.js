// Meta data deletion callback: https://gokids-hk.com/api/threads-data-deletion
// We keep no Threads user data on the server, so the request is complete at once.
const crypto = require('crypto');
const { SITE, parseSignedRequest, readForm } = require('./_threads-shared');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.statusCode = 302;
    res.setHeader('Location', `${SITE}/data-deletion`);
    return res.end();
  }
  const form = await readForm(req);
  const data = parseSignedRequest(form.signed_request);
  if (!data) return res.status(400).json({ error: 'invalid signed_request' });
  const code = crypto.randomBytes(8).toString('hex');
  return res.status(200).json({ url: `${SITE}/data-deletion?code=${code}`, confirmation_code: code });
};
