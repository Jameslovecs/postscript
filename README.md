# Postscript

**Your inbox, in perspective.** A complete browser-local email interest explorer. Import your mail, discover recurring themes, open the underlying evidence, and correct the portrait.

[Try Postscript](https://postscript-mail-atlas.jamesbonds520.chatgpt.site)

## What works

- Import Gmail Takeout / Apple Mail **MBOX**, individual **EML**, **CSV**, and **JSON**.
- MIME decoding, multipart text extraction, message deduplication, reference-based threads, invalid-record reporting, cancellable background parsing.
- Eight transparent bilingual topic families, custom keyword topics, repeated subject-word suggestions, and user confirmations / dismissals.
- Evidence view with original plain-text email, sender, and date. No remote images, executable mail HTML, or attachment previews.
- Event invitations and registration confirmations, with later cancellations taking precedence within the same thread. No attendance claims.
- Full-text search, topic and date filtering, pagination, monthly activity, familiar senders.
- English by default, Simplified Chinese option, responsive layouts, keyboard search (`Cmd/Ctrl+K`), focus-managed dialogs.
- Browser-local persistence, source removal, full data deletion, email JSON export/reimport, and Markdown profile export.
- Explicitly labeled fictional inbox to explore without sharing any data.
- Optional direct read-only Gmail import with Google Identity Services. **The public deployment does not ship with a Google OAuth client configured.** See [Gmail setup](docs/GMAIL_SETUP.md). File imports work for everyone immediately.

## Run locally

Node.js 22.12+ or 24+ recommended.

```sh
npm ci
npm run dev
```

Open the URL Vite prints (normally http://127.0.0.1:5173). If another app uses that port, Vite prints the next available port.

```sh
npm test       # parser, inference, privacy rendering and export round-trip tests
npm run check # TypeScript
npm run build # production output in dist/
npm run preview
```

No database, model API key, paid service, or server secrets are needed.

## Import formats

For Gmail, open [Google Takeout](https://takeout.google.com/), deselect everything, select Mail, choose the labels you need, and create a ZIP export. Unzip it first, then select the `.mbox` file. Start with an events/newsletters label rather than an entire multi-gigabyte account.

CSV headers: `subject,from,date,text`. Quote fields containing commas or newlines.

JSON accepts an email array or `{ "mails": [...] }` / `{ "messages": [...] }`:

```json
[
  {
    "id": "optional-stable-id",
    "threadId": "optional-thread-id",
    "subject": "An event",
    "from": "Organizer <hello@example.com>",
    "date": "2026-12-08T18:00:00Z",
    "text": "Email body"
  }
]
```

Files: up to 80 MB each / 100 MB per batch / 30 files per batch / 15,000 messages per file / 30,000 messages per workspace. Use UTF-8 exports. Invalid messages are skipped with a warning; a failed batch does not partially replace the current workspace. Binary attachments are not imported. JSON email backups restore emails; custom topics and corrections are not included in that email-only export.

## Architecture

- React 19 + TypeScript + Vite; static production assets.
- `src/importer.ts` and `src/import.worker.ts`: file parsing off the UI thread, PostalMime for MIME.
- `src/analysis.ts`: deterministic, inspectable inference. No hidden model calls.
- `src/gmail.ts`: explicit Google authorization, short-lived memory-only token, bounded imports, four concurrent reads, cancellation.
- `src/App.tsx`: product flows and English/Chinese copy.
- IndexedDB via idb-keyval stores mail on the visitor’s browser profile. It is **not app-encrypted**. The device/browser security boundary matters.

## Inference limits

Topics are keyword matches in email content, not a semantic language model or personality assessment. A registration confirmation/reply is a stronger _email signal_ than an invitation; it is not evidence of attendance, and a received reply may have been written by someone else. Repeated engagement requires four distinct matching threads with two containing stronger signals. Emerging patterns require three threads or one stronger signal. The rest are early signals. Confirm/dismiss feedback affects the portrait; it does not train a model. No sensitive-trait profiling.

Threading uses MIME References / In-Reply-To / Message-ID where available; JSON/CSV without a thread ID uses normalized subjects. Incomplete email exports can split threads or merge identical subjects. Event cancellation tracking requires matching thread identity.

## Deployment

Static hosting only. `npm run build`, then publish `dist/` to any HTTPS static host. No paid tier is required. The Sites deployment manifest lives at `.openai/hosting.json`; remove or replace its project ID if creating a new Sites project.

[Deployment guide](docs/DEPLOYMENT.md) · [Privacy](docs/PRIVACY.md) · [Gmail setup](docs/GMAIL_SETUP.md) · [Validation](docs/VALIDATION.md)

## Ownership

MIT licensed. No production mail, OAuth tokens, client secrets, or real user data belong in this repository. Test fixtures and the sample inbox are fictional. Do not commit exports or `.env` files.
