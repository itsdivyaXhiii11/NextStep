// Run locally with npm run gmail:authorize. Never commit the generated token.
require('dotenv').config();
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GMAIL_SENDER } = process.env;
if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
  console.error('Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env first.');
  process.exit(1);
}
const redirect = 'http://127.0.0.1:53682/oauth2callback';
const state = crypto.randomBytes(32).toString('hex');
const output = path.resolve('.gmail-oauth.json');
if (fs.existsSync(output)) {
  console.error('Token file already exists. Securely move or remove it before authorizing again.');
  process.exit(1);
}
const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
authUrl.search = new URLSearchParams({
  client_id: GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code',
  scope: 'https://www.googleapis.com/auth/gmail.send',
  access_type: 'offline', prompt: 'consent', state,
  ...(GMAIL_SENDER ? { login_hint: GMAIL_SENDER } : {}),
}).toString();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirect);
  if (url.pathname !== '/oauth2callback' || url.searchParams.get('state') !== state) {
    res.writeHead(400).end('Invalid callback.');
    return;
  }
  try {
    const code = url.searchParams.get('code');
    if (!code) throw new Error('Authorization was declined or no code was returned.');
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: redirect, grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Token exchange failed (HTTP ' + response.status + ').');
    const token = await response.json();
    if (!token.refresh_token) throw new Error('No refresh token returned. Revoke the prior grant and try again.');
    fs.writeFileSync(output, JSON.stringify({ refresh_token: token.refresh_token }, null, 2), { mode: 0o600, flag: 'wx' });
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Authorization saved locally. You may close this tab.');
    console.log('Saved .gmail-oauth.json locally. Copy its refresh_token to the server secret GOOGLE_REFRESH_TOKEN.');
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'text/plain' }).end('Authorization failed. Check the terminal.');
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    clearTimeout(timer);
    server.close();
  }
});
const timer = setTimeout(() => {
  console.error('Authorization timed out.');
  server.close();
  process.exitCode = 1;
}, 5 * 60 * 1000);
server.on('error', err => {
  clearTimeout(timer);
  console.error('Could not start local callback server:', err.message);
  process.exitCode = 1;
});
server.listen(53682, '127.0.0.1', () => {
  console.log('Open this URL in your browser and choose the sender Gmail account:\n' + authUrl);
});
