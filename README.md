# Wyntek Technologies — site + admin dashboard

The Wyntek Technologies website: a marketing site, a password-protected admin
dashboard, and a scripts/templates shop with Paystack checkout.

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in your values, see below
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the site, and
[http://localhost:3000/admin](http://localhost:3000/admin) for the dashboard
(default password: `wyntek-admin` until you set `ADMIN_PASSWORD`).

## Environment variables (`.env.local`)

| Variable | Required? | What it's for |
|---|---|---|
| `ADMIN_PASSWORD` | Before going live | Password for `/admin`. Defaults to `wyntek-admin`. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Optional | Instant alerts for new leads, script sales, and disputes. Setup steps are in `lib/notify.js`. |
| `NEXT_PUBLIC_SITE_URL` | Only once deployed | Your live domain, used for SEO tags, the sitemap, and Paystack redirects. **Leave blank during local/phone testing** — the checkout code auto-detects the correct address from the incoming request. |
| `PAYSTACK_SECRET_KEY` | Before selling scripts | `sk_test_...` for testing, `sk_live_...` once live. Without it, the Buy button falls back to a WhatsApp message instead of checkout. |
| `RESEND_API_KEY` | Optional | Lets "Resend link" (Disputes tab) email a fresh download link to the buyer automatically, and lets your dispute thread replies email the buyer too. Free at [resend.com](https://resend.com). Without it, the link is copied to your clipboard instead, and thread replies are still saved and shown to the buyer next time they open their download page — they just aren't emailed. |
| `CRON_SECRET` | Optional | Any random string. Lets an unattended cron job trigger the daily digest via `/api/cron/digest?secret=...`. Not needed for the "Send digest now" button in the dashboard. |

## Testing the scripts-shop checkout locally

1. Get a free Paystack test key (`sk_test_...`) from your Paystack dashboard —
   no business verification needed for test mode.
2. Put it in `.env.local` as `PAYSTACK_SECRET_KEY`, leave `NEXT_PUBLIC_SITE_URL`
   blank, restart `npm run dev`.
3. Buy a script, pay with a
   [Paystack test card](https://paystack.com/docs/payments/test-payments/)
   (e.g. `4084 0840 8408 4081`, any future expiry, CVV `408`, PIN `0000`,
   OTP `123456`). No real money moves.
4. You'll land on `/download/[token]` once `checkout/verify` confirms the
   payment — that's the full initialize → pay → verify → download loop.

To test from your **phone** instead of the same computer: run
`npm run dev -- -H 0.0.0.0`, find your computer's LAN IP
(`hostname -I` / `ipconfig getifaddr en0`), and browse to
`http://<that-ip>:3000` from your phone (not `localhost`, which means the
phone itself, not your computer).

## Admin dashboard features

- **Projects** — portfolio items shown on the site.
- **Scripts shop** — products for sale, with file upload or a live
  customizer template; a running list of **Sales** underneath.
- **Disputes** — issues buyers report from their download page (file not
  working, wrong item, refund request, etc). Each one triggers a Telegram
  alert and can be marked resolved/reopened. Disputes are now a two-way
  reply thread, not a one-shot form: the buyer sees the same thread on
  their download page (looked up by their download token, no login needed)
  and can keep adding messages; replying from the admin dashboard sends a
  Telegram alert to the buyer's copy of the thread and, if `RESEND_API_KEY`
  is set, emails them so they don't have to keep checking the page. A
  buyer reply automatically reopens a resolved dispute. The private
  "Resolution note" field is separate from the thread — it's for your own
  records and is never shown to the buyer. "Resend link" resets the
  buyer's download count/expiry and, if `RESEND_API_KEY` is set, emails them
  the fresh link automatically — otherwise it's copied to your clipboard.
  If a buyer paid but never got a link at all, they can report it via the
  public `/report-issue` page; "Verify with Paystack" on that dispute checks
  the real transaction, and "Create purchase & send link" recovers it. Note:
  the reply thread only works for disputes filed with a valid download
  token — a `/report-issue` report with no matching purchase has no token,
  so there's nothing to look the thread up by; those still need a manual
  reply via "Email buyer" or by resolving the underlying purchase first.
  CSV export and a coupon-code manager also live under Scripts shop.
- **Coupon codes** — percentage or fixed-amount discounts for the scripts
  shop, with an optional max-uses cap and expiry date. Buyers apply them at
  checkout; the discount is always re-validated server-side, never trusted
  from the browser.
- **Customers** — every buyer/lead/disputant rolled up by email, with total
  spend, purchase history, and linked disputes/leads in one expandable view.
- **Daily digest** — an optional once-a-day Telegram summary of overdue
  invoices, open disputes, and leads untouched for 3+ days. Test it anytime
  from Site settings, or wire up a real cron job with `CRON_SECRET` (see
  that section in the dashboard for the exact command).
- **Leads** — contact-form submissions, with status pipeline
  (new/contacted/won/lost), follow-up dates, and private notes.
- **Testimonials**, **Quotes**, **Invoices** (with CSV export and
  downloadable HTML invoices), **Site settings**, and a one-click
  **backup download** (zips up everything in `data/`).

The Overview tab's revenue figures include both invoiced client work and
script sales, with a 6-month revenue chart for a quick trend view.

## Data storage

Everything lives in flat JSON files under `data/` (`products.json`,
`purchases.json`, `disputes.json`, `coupons.json`, `leads.json`, `invoices.json`,
`testimonials.json`, `projects.json`, `customizer-configs.json`) plus
uploaded files/images in `public/uploads`. Use **Download backup** in the
admin sidebar to get a zip of all of it. There's no database — back this up
regularly once you're live.

## Deploying

Set `ADMIN_PASSWORD`, `PAYSTACK_SECRET_KEY` (live key), and
`NEXT_PUBLIC_SITE_URL` (your real domain) on your host, then build and start
normally:

```bash
npm run build
npm start
```
