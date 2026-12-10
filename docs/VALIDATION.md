# Validation record

Validated on 2026-12-10.

## Automated checks

- 20 Node/TypeScript tests pass (`npm test`).
- TypeScript and production compilation pass (`npm run build`).
- Dependency audit reports zero known vulnerabilities at the time of the build.
- Coverage includes MIME headers / quoted-printable / multipart HTML, MBOX envelope splitting, CSV quoted newlines, JSON row validation, malformed and oversized inputs, duplicate merging, backup round trip, thread counting, cancellation precedence, invitation-vs-registration distinctions, bilingual keywords, sender-domain matching, and month aggregation.

## Browser checks

Using the actual browser application and its file chooser, not injected application state:

- Opened the fictional inbox and verified 22 messages / 21 threads / 8 registration records.
- Opened a topic and its original email evidence; confirmed an interest.
- Searched for “hackathon” and received the two matching messages.
- Imported `tests/fixtures/inbox.json` using the file chooser. The fixture is synthetic and contains five messages across four threads. Import replaced the explicitly labeled example inbox.
- Reloaded the page and verified that the five imported messages persisted.
- Created a custom Luma topic, dismissed it, and restored it.
- Verified English / Simplified Chinese switching and responsive layout at 1440 × 1000 and 390 × 844. The mobile document width remained 390 px (no horizontal overflow).
- Opened the synthetic HTML/script payload and verified it rendered literally as plain text.
- Browser error/warning log was empty during these checks.

## Not claimed as verified

- A real Google OAuth sign-in / Gmail API import: no operator OAuth client was configured. Google authorization and approval requirements are documented in `GMAIL_SETUP.md`.
- Whole-account, multi-gigabyte Takeout imports: intentionally outside supported file limits.
- Cross-device sync or cloud mail storage: not implemented or advertised.
- Event attendance or psychological/personality accuracy: cannot be established from mail.
