const crypto = require('crypto');
const { esc, rand, buildOrder, sendBrevo } = require('./_shared');

const readRaw = async (req) => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c); };

const BLUE = '#1665d8', INK = '#0f1b33', SUN = '#ffd23f';
const F = "font-family:Poppins,'Segoe UI',Arial,sans-serif;";

const rows = (o) => o.lines.map((l) => `<tr><td style="padding:12px 0;border-bottom:1px solid #d9e0ee;${F}font-size:14px"><b>${esc(l.name)}</b><br><span style="color:#5d6a85;font-size:12px">${l.qty} × R${rand(l.price)} · ${esc(l.unit)}</span></td><td align="right" style="padding:12px 0;border-bottom:1px solid #d9e0ee;${F}font-size:14px;font-weight:700">R${rand(l.total)}</td></tr>`).join('');

const totalBox = (o) => `<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;background:${INK};border-radius:12px"><tr><td style="padding:16px 18px;color:#fff;${F}font-size:14px">Total paid</td><td align="right" style="padding:16px 18px;color:${SUN};${F}font-size:22px;font-weight:700">R${rand(o.total)}</td></tr></table>`;

const btn = (href, label) => `<a href="${href}" style="display:inline-block;background:${SUN};color:${INK};${F}font-weight:700;font-size:14px;text-decoration:none;padding:12px 20px;border-radius:99px;margin:6px 8px 0 0">${label}</a>`;

const shell = (pill, title, inner) => `<!doctype html><html><body style="margin:0;background:#eef2fa"><table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2fa"><tr><td align="center" style="padding:24px 12px"><table width="600" cellpadding="0" cellspacing="0" style="max-width:100%;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:${BLUE};padding:22px 26px"><span style="display:inline-block;background:#fff;color:${BLUE};${F}font-size:26px;font-weight:700;padding:2px 16px;border-radius:6px">LINK</span><span style="color:#fff;${F}font-size:13px;float:right;line-height:40px">December 2026 · Mbombela</span></td></tr>
<tr><td style="padding:28px 26px;color:${INK};${F}font-size:14px;line-height:1.6"><span style="display:inline-block;background:${SUN};${F}font-size:12px;font-weight:700;padding:4px 12px;border-radius:99px">${pill}</span><h1 style="${F}font-size:24px;line-height:1.25;margin:14px 0 10px">${title}</h1>${inner}</td></tr>
<tr><td style="background:${BLUE};padding:16px 26px;color:#fff;${F}font-size:12px">Your local, LINKED. · +27 74 571 8332 · office@getlinked.co.za · getlinked.co.za</td></tr></table></td></tr></table></body></html>`;

const waNumber = (p) => { const d = String(p).replace(/\D/g, ''); return d.startsWith('0') ? '27' + d.slice(1) : d; };

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const raw = await readRaw(req);
  const sig = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(raw).digest('hex');
  if (sig !== req.headers['x-paystack-signature']) { console.error('webhook: bad signature'); return res.status(401).end(); }

  const event = JSON.parse(raw.toString('utf8'));
  if (event.event !== 'charge.success') return res.status(200).end();

  const { reference, metadata } = event.data;
  const c = metadata.customer;
  const first = esc(c.name.split(' ')[0]);
  const order = buildOrder(metadata.lines);

  const ownerHtml = shell('New client', `${esc(c.name)} just paid R${rand(order.total)}`, `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2fa;border-radius:12px"><tr><td style="padding:14px 18px;${F}font-size:14px;line-height:1.7">
      <b>${esc(c.name)}</b>${c.business ? ' · ' + esc(c.business) : ''}<br>
      <a href="mailto:${esc(c.email)}" style="color:${BLUE}">${esc(c.email)}</a><br>${esc(c.phone)}
      ${c.notes ? `<br><i style="color:#5d6a85">“${esc(c.notes)}”</i>` : ''}
    </td></tr></table>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">${rows(order)}</table>${totalBox(order)}
    <p>${btn('mailto:' + esc(c.email) + '?subject=Your LINK order ' + esc(reference), 'Reply to client')}${btn('https://wa.me/' + waNumber(c.phone), 'WhatsApp')}</p>
    <p style="color:#5d6a85;font-size:12px">Paystack reference: ${esc(reference)}</p>`);

  const clientHtml = shell('Order confirmed', `Thank you, ${first}. You're LINKED!`, `
    <p>We've received your payment and we're excited to work with you${c.business ? ' and ' + esc(c.business) : ''}. Here is your receipt.</p>
    <table width="100%" cellpadding="0" cellspacing="0">${rows(order)}</table>${totalBox(order)}
    <h2 style="${F}font-size:16px;margin:26px 0 6px">What happens next</h2>
    <p style="margin:0">1. A member of the LINK team contacts you within 1 working day.<br>2. We confirm your details, artwork and dates with you.<br>3. Your local reach begins.</p>
    <p style="margin-top:20px">Need us sooner?<br>${btn('tel:+27745718332', 'Call +27 74 571 8332')}${btn('https://wa.me/27745718332', 'WhatsApp us')}</p>
    <p style="color:#5d6a85;font-size:12px;margin-top:22px">Reference: ${esc(reference)}</p>`);

  // Send both; one failing never blocks the other, and we always answer 200 so Paystack doesn't re-send duplicates.
  const results = await Promise.allSettled([
    sendBrevo({ to: process.env.OWNER_EMAIL, subject: `New client: ${c.name} · R${rand(order.total)} (${reference})`, html: ownerHtml }),
    sendBrevo({ to: c.email, toName: c.name, subject: `You're LINKED, ${c.name.split(' ')[0]}! Order ${reference} confirmed`, html: clientHtml }),
  ]);
  results.forEach((r, i) => r.status === 'rejected' && console.error(['owner', 'client'][i] + ' email failed:', r.reason.message));
  return res.status(200).end();
};

// Must come AFTER the handler is assigned, or module.exports is overwritten and Vercel never sees it.
module.exports.config = { api: { bodyParser: false } };
