# Privacy and data handling

Postscript runs mail imports and analysis in the visitor's browser. Mail text, source metadata, custom topics, and corrections are stored in that browser's IndexedDB. This data is not sent to Postscript servers or to a language model. Different visitors do not share an email database.

Application files are served by the hosting provider, which may keep normal access logs. Postscript adds no analytics or advertising scripts. Optional Gmail authorization loads Google Identity Services and calls Google's Gmail API directly. Those interactions are subject to Google's own policies.

Mail is displayed as escaped plain text. Remote mail images, tracking pixels, and links are not automatically requested. Attachments are not retained in the workspace. Exported JSON and Markdown may contain private information.

Browser storage is not encrypted by Postscript. Anyone with access to the same device/browser profile may read it. Storage may be lost if the user clears browser data, uses a private session, changes origin, or the browser evicts storage. There is no cloud sync. Export before changing devices.

Remove a data source to remove its stored mail. Settings → Clear removes the current workspace. Google tokens are session-memory-only and can be revoked using Settings → Disconnect or the user's Google account permissions page.

The product does not infer protected/sensitive personal traits or make eligibility decisions. Topic matches are fallible observations, always linked to their underlying emails.
