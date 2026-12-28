// Gmail API transport. Credentials stay on the server.
const EMAIL = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

function validAddress(value) {
  return typeof value === 'string' && value.length <= 254 && !/[\r\n]/.test(value) && EMAIL.test(value);
}

function encodeSubject(subject) {
  // RFC 2047 encoded words, each below the 75-character limit.
  const clean = String(subject).replace(/[\r\n]+/g, ' ');
  const words = [];
  let part = '';
  for (const char of clean) {
    if (Buffer.byteLength(part + char, 'utf8') > 42) {
      words.push(part);
      part = '';
    }
    part += char;
  }
  if (part) words.push(part);
  return words.map(w => '=?UTF-8?B?' + Buffer.from(w).toString('base64') + '?=').join('\r\n ');
}

function makeMessage(from, to, subject, html) {
  if (!validAddress(from) || !validAddress(to)) throw new Error('Invalid email address');
  const body = Buffer.from(String(html), 'utf8').toString('base64').match(/.{1,76}/g) || [];
  return [
    'From: GSSS NextStep <' + from + '>',
    'To: ' + to,
    'Subject: ' + encodeSubject(subject),
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    body.join('\r\n'),
  ].join('\r\n');
}

function createGmailTransport({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  let cachedToken = null;
  let refreshing = null;

  function configured() {
    return Boolean(validAddress(env.GMAIL_SENDER) && env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REFRESH_TOKEN);
  }

  async function refreshToken() {
    const response = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: env.GOOGLE_REFRESH_TOKEN,
        grant_type: 'refresh_token',
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Google token refresh failed (HTTP ' + response.status + ')');
    const data = await response.json();
    if (!data.access_token) throw new Error('Google token response missing access token');
    cachedToken = { value: data.access_token, expires: Date.now() + Math.max(0, Number(data.expires_in || 3600) - 60) * 1000 };
    return cachedToken.value;
  }

  async function accessToken() {
    if (cachedToken && cachedToken.expires > Date.now()) return cachedToken.value;
    if (!refreshing) refreshing = refreshToken().finally(() => { refreshing = null; });
    return refreshing;
  }

  async function send(to, subject, html) {
    if (!configured()) throw new Error('Gmail is not configured');
    const raw = Buffer.from(makeMessage(env.GMAIL_SENDER, to, subject, html)).toString('base64url');
    const token = await accessToken();
    const response = await fetchImpl('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      if (response.status === 401) cachedToken = null;
      throw new Error('Gmail send failed (HTTP ' + response.status + ')');
    }
    return true;
  }
  return { configured, send };
}

module.exports = { createGmailTransport, makeMessage, validAddress };
