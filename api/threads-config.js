// What the admin page needs to start Threads login. The app id is public; the secret never leaves the server.
const { REDIRECT_URI, SCOPES, appId, appSecret } = require('./_threads-shared');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    appId: appId(),
    redirectUri: REDIRECT_URI,
    scopes: SCOPES,
    ready: Boolean(appId() && appSecret())
  });
};
