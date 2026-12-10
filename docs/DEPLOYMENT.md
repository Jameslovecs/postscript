# Deployment and ownership

The canonical source repository is `https://github.com/Jameslovecs/postscript`. The production build is entirely static.

```sh
npm ci
npm test
npm run build
```

Publish `dist/` to an HTTPS static host. Relative asset URLs are supported; the favicon uses the root path. No environment variables are necessary for mail-file imports. The optional `VITE_GOOGLE_CLIENT_ID` is public and compiled into client code; **never put a client secret in any VITE variable**.

The checked-in `.openai/hosting.json` binds this source to its Sites project with `static.directory = dist`. Sites deployment is public because the operator requested a shareable product. This makes application code/assets public, not visitor mail. GitHub is a separate public source remote; the Sites source remote is managed by the deployment workflow.

No paid features, billing accounts, external AI models, or subscriptions were activated. Any future paid hosting, Google compliance service, or model API requires the operator's approval.

## Updating

1. Edit source, run tests and production build.
2. Publish the exact tested build to the intended hosting project.
3. Push matching source and setup documents to GitHub.
4. Verify anonymous HTTP access and the import → evidence → refresh flow.

## Known boundaries

- Direct public Gmail login requires operator-owned Google OAuth configuration/approval; currently file import is the universal path.
- Rule-based, explainable topic matching; not an LLM summarizer.
- Local browser data only; no cross-device sync or unattended Gmail refresh.
- Email-only backups do not restore custom topics/corrections.
- Limits protect browser responsiveness; large Gmail accounts should be exported by label.
