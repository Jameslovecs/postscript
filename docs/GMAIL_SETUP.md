# Direct Gmail connection

File imports are fully functional without Google setup. Direct Gmail authorization is implemented but **not configured or verified on the public deployment**. Google OAuth client ownership and any required restricted-scope approval must be completed by the operator.

## Free development setup

1. Create or select a project in Google Cloud Console. Enabling the Gmail API does not require turning on a paid model service.
2. Enable **Gmail API**.
3. Configure the OAuth consent screen, support contact, audience, and application name. For testing, add your own Google account as a test user.
4. Add scope `https://www.googleapis.com/auth/gmail.readonly`.
5. Create an OAuth client of type **Web application**.
6. Add the exact website origin to **Authorized JavaScript origins**, e.g. `http://127.0.0.1:5173` or your HTTPS deployment origin. Port and hostname must match. The GIS token model does not need a redirect URI for this popup flow.
7. Use the **client ID**, ending in `.apps.googleusercontent.com`. Never use or paste a client secret into this app.
8. For a local deployment, copy `.env.example` to `.env.local`, set `VITE_GOOGLE_CLIENT_ID`, and restart Vite. For deployment, rebuild with that variable. A client ID is a public identifier, not a secret.
9. Alternatively, open **Add a source → Connect Gmail directly** and enter your own client ID in this browser session.
10. Authorize read-only access, choose a query and limit, and import. The code reads messages directly from Google into the browser; tokens are kept in memory only, not localStorage/IndexedDB.

## Public access

Gmail read-only is a restricted scope. A test-mode app is limited to configured testers. Public access may require Google verification and additional requirements depending on architecture and use. Do not claim unrestricted Gmail login until Google has approved the relevant setup. This release makes no such claim.

No operator-owned OAuth project or credentials were available during implementation. A code deployment cannot complete Google's owner/verification steps on its own. The free MBOX/EML/CSV/JSON path remains available to all public visitors.

## Permissions and behavior

- No send, modify, or delete scopes.
- User-initiated imports only, no background sync.
- 100 / 500 / 1,000 messages per import; Gmail query controls the date/topic scope.
- Fetches up to four message bodies concurrently; rate-limit and authorization errors are surfaced. Retry is explicit.
- A cancelled or failed import leaves the pre-existing library untouched.
- Settings → Disconnect revokes the session token when one exists. To remove persistent Google grants, use [Google Account connections](https://myaccount.google.com/connections).
- Imported messages remain on the device until removed or cleared.

## References

- [Google token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)
- [List messages](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list)
