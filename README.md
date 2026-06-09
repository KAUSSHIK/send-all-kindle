# Send All Kindle

Send All Kindle is a free, open-source way to get any article onto your Kindle. There are two paths, depending on how much you want to run yourself:

- **📱 iPhone, $0, no server (recommended):** a one-tap Apple Shortcut that extracts the article on your phone and emails it to your Kindle from your own approved email. Nothing to host, no accounts, no cost — ever. **→ [docs/iphone-shortcut.md](docs/iphone-shortcut.md)**
- **🖥️ Self-hosted pipeline (advanced / Android / automation):** a phone-friendly PWA, an HTTP API, a browser extension, an inbound-email path, and a reusable conversion pipeline. Use this for Android, forward-to-Kindle newsletter automation, or batch jobs.

If you have an iPhone and just want to send articles for free, start with the Shortcut — the rest of this README documents the self-hostable pipeline.

## What is implemented

- Mobile-friendly web app with a Web Share Target manifest.
- Browser extension scaffold for one-click sending from the current tab.
- API for creating send jobs, checking status, and receiving inbound email webhooks.
- Pluggable ingest adapters for URLs, Markdown, HTML, plain text, and forwarded email.
- Normalized document model shared by every input type.
- EPUB generator implemented with Node.js built-ins.
- Mailer that either sends through SMTP or writes `.eml` files to a local outbox for development.
- File-backed background job queue with retry-aware status fields.
- Privacy-first retention defaults and cleanup logic.

## Architecture

```text
PWA / browser extension / inbound email / API client
        ↓
apps/api job endpoint
        ↓
packages/ingest adapters
        ↓
packages/core NormalizedDocument
        ↓
packages/converter EPUB builder
        ↓
packages/mailer Kindle email delivery
        ↓
Kindle Personal Documents service
```

## Quick start

```bash
cp .env.example .env
npm test
npm start
```

Open <http://localhost:8787>, enter a URL or text, add your Kindle email address, and press **Send to Kindle**. Without `SMTP_URL`, the app writes RFC822 email files into `data/outbox` so you can inspect the generated message locally.

## Kindle setup

Amazon only accepts personal-document emails from approved senders. Before using a hosted deployment, every user must:

1. Find their Kindle address in Amazon's Kindle personal document settings.
2. Add the deployment's `FROM_EMAIL` value to the **Approved Personal Document E-mail List**.
3. Send a test document from the app.
4. Confirm the generated EPUB appears in their Kindle library or device queue.

If delivery fails, first check that the Kindle address is correct and that `FROM_EMAIL` is approved. Local outbox mode can prove that conversion worked before connecting SMTP.


## Testing locally

Run the automated unit and API tests:

```bash
npm test
```

Run the formatting check used in CI-style validation:

```bash
npm run lint
```

Run an end-to-end smoke test without sending real email:

```bash
npm run smoke
```

The smoke test starts the API on a random local port, submits a Markdown document to `reader@kindle.com`, waits for the job to finish, and verifies that an EPUB attachment was written to a temporary local outbox. This is the safest first test because it does not require SMTP or Amazon Kindle configuration.

To manually test the browser UI in local outbox mode:

1. Start the app with `npm start`.
2. Open <http://localhost:8787>.
3. Enter any Kindle-shaped test address, such as `reader@kindle.com`.
4. Paste a URL, Markdown, HTML, or plain text.
5. Press **Send to Kindle**.
6. Confirm the page shows `Status: sent` and a `Local outbox` path.
7. Open the generated `.eml` file in `data/outbox` and confirm it contains an `application/epub+zip` attachment.

To test real Kindle delivery:

1. Configure `.env` with a real `FROM_EMAIL` and `SMTP_URL`.
2. Add `FROM_EMAIL` to Amazon's approved personal document sender list for the Kindle account.
3. Start the app with `npm start`.
4. Submit a document to the real `@kindle.com` address.
5. Poll `/api/jobs/<job-id>` or watch the UI until the job reaches `sent`.
6. Check the Kindle library/device queue. If the job is `sent` but nothing appears, re-check Amazon's approved sender list and SMTP provider logs.

## API

### Create a send job

```bash
curl -X POST http://localhost:8787/api/send \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com/article","kindleEmail":"you@kindle.com"}'
```

The response includes a job id:

```json
{"id":"job_...","status":"queued"}
```

### Check status

```bash
curl http://localhost:8787/api/jobs/job_...
```

Statuses are `queued`, `processing`, `sent`, `failed`, and `retrying`.

### Inbound email webhook

POST raw RFC822 email to `/api/inbound-email?token=$INBOUND_WEBHOOK_TOKEN`. The receiver maps the email body and attachments into the same normalized document model used by URLs and uploaded content.

## PWA share target

`apps/web/manifest.webmanifest` registers the PWA as a share target for URLs and text. Install the app from a supported browser, then share an article URL to **Send All Kindle**. Browser support differs by platform; if a native share target is unavailable, use the web form or extension.

## Browser extension

Load `apps/extension` as an unpacked Manifest V3 extension. Configure the API base URL and default Kindle address in the extension options page, then click the toolbar button on an article tab.

## Privacy and retention

By default, generated artifacts and outbox files are local to `DATA_DIR`. The worker deletes successful job artifacts after `RETENTION_HOURS`. Hosted operators should keep retention short, use encrypted storage where possible, and avoid retaining full article or email bodies after successful delivery.

## Development

```bash
npm test
npm run lint
npm start
```

This repository intentionally avoids a large framework in the first milestone. The API, web app, and extension are plain JavaScript so the whole stack can be audited and self-hosted easily.
