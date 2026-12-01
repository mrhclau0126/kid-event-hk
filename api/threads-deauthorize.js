// Meta uninstall (deauthorize) callback: https://gokids-hk.com/api/threads-deauthorize
// Tokens live only in the editor's browser session, so there is nothing to revoke here; just acknowledge.
const { parseSignedRequest, readForm } = require('./_threads-shared');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const form = await readForm(req);
  if (!parseSignedRequest(form.signed_request)) return res.status(400).json({ error: 'invalid signed_request' });
  return res.status(200).json({ ok: true });
};
