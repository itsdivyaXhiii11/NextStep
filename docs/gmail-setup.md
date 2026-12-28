# Gmail email setup

NextStep sends transactional messages through the Gmail API using OAuth 2.0. The sender is the Google account that grants the `gmail.send` scope. Recipients come from their NextStep profiles. The Gmail sender and recipient can be different accounts.

## Create credentials

1. In Google Cloud Console, create or select a project and enable the Gmail API.
2. Configure the OAuth consent screen. For an external app in Testing, add the sender as a test user.
3. Create an OAuth client of type **Web application**. Add `http://127.0.0.1:53682/oauth2callback` as an authorized redirect URI.
4. Copy `backend/.env.example` to `backend/.env` if needed. Set `GMAIL_SENDER`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` locally.
5. From `backend`, run `npm install`, then `npm run gmail:authorize`. Open the printed URL and consent using the same account as `GMAIL_SENDER`.
6. The helper writes `.gmail-oauth.json` locally. Copy its `refresh_token` into `GOOGLE_REFRESH_TOKEN` in your server's secret settings. Never commit this file or share the token in chat.

## Deploy and test

Set all four variables in the Render backend's Environment settings, then redeploy. The frontend needs no Gmail secrets. Keep the OAuth client secret and refresh token private.

With an active test coordinator in the student's department, submit an authorized test placement or internship offer. The coordinator receives an in-app notification and the backend attempts to email the address on that coordinator's profile. Check the recipient's inbox and Spam folder. Gmail's Sent folder for the sender and the backend logs can help diagnose issues. API acceptance does not guarantee inbox delivery.

Other existing LOR and document emails use the same transport. Missing credentials skip sending without blocking the application. Delivery failures are logged and do not undo requests.

Google can expire refresh tokens for external apps in Testing after seven days. For ongoing use, review the OAuth publishing and verification requirements in Google Cloud. Gmail has sending limits. For a shared production system, use a team-controlled sender account and revoke the grant if access is no longer needed.

Official references

- https://developers.google.com/workspace/gmail/api/guides/sending
- https://developers.google.com/identity/protocols/oauth2/web-server
