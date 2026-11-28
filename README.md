# LINK December Catalogue

Swipeable catalogue (16 pages) with Add to bag, Paystack checkout and Brevo emails. No build step, no dependencies.

## Files
- `index.html` the carousel, bag and checkout form
- `catalog.json` products and prices (edit here to change prices)
- `pages/` the catalogue pages as images
- `api/checkout.js` checks prices on the server, starts the Paystack payment
- `api/webhook.js` runs after payment: emails you the new client, emails the client a thank-you receipt

## Deploy
1. Put this folder on GitHub (repo root must contain `index.html`).
2. vercel.com > Add New > Project > import the repo > Deploy (no settings to change).
3. Project > Settings > Environment Variables: add everything in `.env.example` with your real values, then Redeploy.
4. Paystack dashboard > Settings > API Keys & Webhooks > Webhook URL: `https://YOUR-DOMAIN/api/webhook`
5. Brevo: Senders, Domains & Dedicated IPs > add and verify the address used as `SENDER_EMAIL`.
6. Test with a `sk_test_` key and Paystack test card, then swap to the `sk_live_` key.
