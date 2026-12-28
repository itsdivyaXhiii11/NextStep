const test = require('node:test');
const assert = require('node:assert/strict');
const { createGmailTransport, makeMessage } = require('../src/services/gmailTransport');

const env = {
  GMAIL_SENDER: 'sender@gmail.com',
  GOOGLE_CLIENT_ID: 'client',
  GOOGLE_CLIENT_SECRET: 'secret',
  GOOGLE_REFRESH_TOKEN: 'refresh',
};

test('builds an encoded HTML message and rejects header injection', () => {
  const message = makeMessage(env.GMAIL_SENDER, 'recipient@gmail.com', 'Hello\r\nBcc: bad', '<p>Hello</p>');
  assert.match(message, /To: recipient@gmail\.com/);
  assert.doesNotMatch(message, /\r\nBcc:/);
  assert.match(message, /Content-Transfer-Encoding: base64/);
  assert.throws(() => makeMessage(env.GMAIL_SENDER, 'a@gmail.com\r\nBcc: b@gmail.com', '', ''), /Invalid/);
});

test('refreshes once for concurrent sends and posts base64url messages', async () => {
  const calls = [];
  const gmail = createGmailTransport({ env, fetchImpl: async (url, options) => {
    calls.push({ url, options });
    if (url.includes('oauth2.googleapis.com')) return { ok: true, json: async () => ({ access_token: 'access', expires_in: 3600 }) };
    return { ok: true };
  } });
  await Promise.all([gmail.send('a@gmail.com', 'First', '<p>One</p>'), gmail.send('b@gmail.com', 'Second', '<p>Two</p>')]);
  assert.equal(calls.filter(c => c.url.includes('oauth2.googleapis.com')).length, 1);
  const send = calls.find(c => c.url.includes('messages/send'));
  assert.equal(send.options.headers.Authorization, 'Bearer access');
  assert.match(Buffer.from(JSON.parse(send.options.body).raw, 'base64url').toString(), /From: GSSS NextStep/);
});

test('missing configuration and failed sends are reported', async () => {
  const missing = createGmailTransport({ env: {} });
  assert.equal(missing.configured(), false);
  await assert.rejects(missing.send('a@gmail.com', 'Test', ''), /not configured/);
  const failing = createGmailTransport({ env, fetchImpl: async url => url.includes('oauth2.googleapis.com')
    ? { ok: true, json: async () => ({ access_token: 'access' }) }
    : { ok: false, status: 403 } });
  await assert.rejects(failing.send('a@gmail.com', 'Test', ''), /HTTP 403/);
});
