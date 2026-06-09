# Send to Kindle from iPhone — the $0, no-server way

This is the easiest way to send any article to your Kindle for free, with **no
server, no account, and nothing to pay for, ever**. An Apple Shortcut extracts
the readable article on your phone and emails it to your Kindle from your own
email account.

It works because of two facts:

- iOS Shortcuts has a built-in **Get Article using Safari Reader** action that
  pulls clean article text (title, author, body) entirely on-device.
- Amazon's Send-to-Kindle email service accepts **HTML and TXT attachments
  directly** (it converts them to Kindle format for you), as long as the email
  comes from an address on your **Approved Personal Document E-mail List** — and
  that can be your own everyday email address.

So the whole pipeline runs on your phone: **Safari → Shortcut → Mail → Kindle.**

---

## One-time setup (about 2 minutes)

### 1. Find your Kindle email and approve your own address

1. On a computer or browser, go to Amazon → **Manage Your Content and Devices**
   → **Preferences** → **Personal Document Settings**
   (<https://www.amazon.com/sendtokindle/email>).
2. Note your Kindle address — it looks like `yourname@kindle.com`.
3. Under **Approved Personal Document E-mail List**, click **Add a new approved
   e-mail address** and add the email address your iPhone's Mail app sends from
   (your iCloud, Gmail, etc.). This is the "From" address the Shortcut will use.

> If you skip step 3, Amazon will silently drop the email. This one-time
> approval is the only setup the whole system requires.

### 2. Build the Shortcut

1. Open the **Shortcuts** app → **+** to create a new shortcut → name it
   **Send to Kindle**.
2. Tap the settings/info button (ⓘ or the name at the top) and turn on
   **Show in Share Sheet**. For **Share Sheet Types**, accept **URLs**,
   **Safari web pages**, and **Articles** (turn the others off).
3. Add these actions, in order:

   | # | Action | Settings |
   |---|--------|----------|
   | 1 | **Get Article using Safari Reader** | Input: **Shortcut Input** (the shared page). Extracts clean title + body. |
   | 2 | **Make HTML from Rich Text** | Input: the **Article** from step 1. Produces clean HTML that Kindle reflows nicely. |
   | 3 | **Send Email** | Recipient: your **`@kindle.com`** address. Attachment: the **HTML** from step 2. Subject: the Article's **Name** (optional). Turn **Show Compose Sheet → Off** so it sends in one tap from your default (approved) account. |

4. Tap **Done**.

### 3. Use it

Open any article in Safari → tap **Share** → scroll to **Send to Kindle**. A few
seconds later it lands in your Kindle library and on your device. That's it.

---

## Make it nicer (optional)

- **Control the title shown on Kindle.** Insert a **Set Name** action between
  steps 2 and 3, naming the file `[Article Name].html`. Kindle uses the
  attachment filename as the document title.
- **Rock-solid fallback format.** If an attachment ever fails to send, swap
  step 2 for **Make PDF** (input = the Article) → **Set Name**
  `[Article Name].pdf` → attach the PDF. PDFs always attach cleanly; they just
  reflow less gracefully than HTML on Kindle.
- **Non-article pages.** `Get Article using Safari Reader` only works on
  reader-friendly pages. For anything else, add an **If** check: if the article
  is empty, fall back to **Get Contents of Web Page** (or just email the URL as
  text) so the Shortcut never dead-ends.
- **Selected text instead of a whole page.** Add a second Shortcut (or a
  branch) that takes **Text** from the share sheet and emails it as a `.txt`
  attachment — handy for newsletters and snippets.

---

## Why this beats running a server

| | iPhone Shortcut (this doc) | Hosted web app / API (this repo's `apps/`) |
|---|---|---|
| Cost to you | **$0**, forever | Free tiers exist, but you babysit a deployment |
| Cost to users | $0 | $0 |
| Accounts / signup | None | None, but you operate it |
| Email sending | Your own Mail account | Needs an SMTP relay + approved sender domain |
| Article extraction | Apple's on-device Safari Reader | The repo's regex-based extractor (less robust) |
| Works offline-ish | Runs on-device | Needs the server up |

The server pipeline in this repo (`apps/api`, `packages/*`) is still useful for
**Android**, for **forward-to-Kindle email automation**, and for **batch/RSS**
jobs — but for "I just want to send this article from my iPhone for free," the
Shortcut is strictly simpler and cheaper.

---

## Troubleshooting

- **Nothing arrives on the Kindle.** Re-check that your Mail account's exact
  address is on Amazon's Approved Personal Document E-mail List, and that you're
  sending to your `@kindle.com` address (not your login email).
- **"Show Compose Sheet" keeps popping up.** That's the toggle in the Send Email
  action — turn it off for one-tap silent send. Leave it on if you'd rather
  review before sending.
- **Article looks empty.** The page wasn't reader-compatible; use the
  fallback above.
- **Big pages won't send.** Amazon caps attachments at 50 MB. HTML articles are
  tiny, so this only bites image-heavy PDFs.

## Sources

- Get Article using Safari Reader — <https://matthewcassinelli.com/actions/get-article-using-safari-reader/>
- Send to Kindle (Email) — <https://www.amazon.com/sendtokindle/email>
- Supported file types — <https://www.amazon.com/gp/help/customer/display.html?nodeId=G5WYD9SAF7PGXRNA>
