const crypto = require('crypto');
const { esc, buildOrder } = require('./_shared');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const { items, customer = {} } = req.body || {};
    const name = String(customer.name || '').trim().slice(0, 100);
    const email = String(customer.email || '').trim().slice(0, 150);
    const phone = String(customer.phone || '').trim().slice(0, 30);
    const business = String(customer.business || '').trim().slice(0, 120);
    const notes = String(customer.notes || '').trim().slice(0, 500);
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Please enter your name and a valid email.' });

    const order = buildOrder(items);
    const origin = process.env.SITE_URL || `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
    const reference = 'LINK-' + crypto.randomBytes(6).toString('hex').toUpperCase();

    const r = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        email,
        amount: order.total * 100, // Paystack uses the smallest unit (cents)
        currency: 'ZAR',
        reference,
        callback_url: `${origin}/`,
        // Paystack hands this back in the webhook, so no database is needed.
        metadata: { customer: { name, email, phone, business, notes }, lines: order.lines.map(({ id, qty }) => ({ id, qty })) },
      }),
    });
    const data = await r.json();
    if (!r.ok || !data.status) return res.status(502).json({ error: data.message || 'Paystack could not start the payment.' });
    return res.status(200).json({ url: data.data.authorization_url });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
};
