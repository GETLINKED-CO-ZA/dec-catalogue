const crypto = require('crypto');
const { esc, rand, buildOrder, sendBrevo } = require('./_shared');

module.exports.config = { api: { bodyParser: false } }; // we need the raw body to check the signature

const readRaw = async (req) => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c); };

const table = (order) => `
<table style="width:100%;border-collapse:collapse;font-size:14px">
${order.lines.map((l) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e9f2">${esc(l.name)} × ${l.qty}<br><span style="color:#6b7488;font-size:12px">${esc(l.unit)}</span></td><td style="padding:8px 0;border-bottom:1px solid #e5e9f2;text-align:right">R${rand(l.total)}</td></tr>`).join('')}
<tr><td style="padding:10px 0;font-weight:700">Total paid</td><td style="padding:10px 0;text-align:right;font-weight:700">R${rand(order.total)}</td></tr></table>`;

const wrap = (inner) => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f1b33"><div style="background:#1665d8;color:#fff;padding:18px 22px;font-size:22px;font-weight:700">LINK</div><div style="padding:22px">${inner}</div></div>`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const raw = await readRaw(req);
  const sig = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(raw).digest('hex');
  if (sig !== req.headers['x-paystack-signature']) return res.status(401).end();

  const event = JSON.parse(raw.toString('utf8'));
  if (event.event !== 'charge.success') return res.status(200).end();

  try {
    const { reference, metadata } = event.data;
    const c = metadata.customer;
    const order = buildOrder(metadata.lines);

    // 1) New client + order alert to you
    await sendBrevo({
      to: process.env.OWNER_EMAIL,
      subject: `New order ${reference}: ${c.name} (R${rand(order.total)})`,
      html: wrap(`<h2>New client order</h2>
        <p><b>${esc(c.name)}</b>${c.business ? ' · ' + esc(c.business) : ''}<br>${esc(c.email)} · ${esc(c.phone)}</p>
        ${c.notes ? `<p><i>${esc(c.notes)}</i></p>` : ''}${table(order)}<p style="color:#6b7488;font-size:12px">Paystack reference: ${esc(reference)}</p>`),
    });

    // 2) Thank-you + receipt to the client
    await sendBrevo({
      to: c.email, toName: c.name,
      subject: `Thank you, ${c.name.split(' ')[0]}. Your LINK order is confirmed`,
      html: wrap(`<h2>Thank you, ${esc(c.name.split(' ')[0])}!</h2>
        <p>We've received your payment and our team will contact you within 1 working day to get everything started.</p>
        ${table(order)}
        <p style="margin-top:18px">Questions? Call +27 74 571 8332 or email office@getlinked.co.za.</p>
        <p style="color:#6b7488;font-size:12px">Reference: ${esc(reference)}</p>`),
    });
    return res.status(200).end();
  } catch (e) {
    console.error('webhook error', e);
    return res.status(500).end(); // Paystack will retry
  }
};
