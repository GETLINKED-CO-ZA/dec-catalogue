const catalog = require('../catalog.json');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rand = (n) => n.toLocaleString('en-ZA', { minimumFractionDigits: 0 });

// Price lookup happens on the server so nobody can edit prices in the browser.
function buildOrder(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length || rawItems.length > 20) throw new Error('Your bag is empty.');
  const lines = rawItems.map(({ id, qty }) => {
    const item = catalog.items[id];
    const q = Number(qty);
    if (!item || !Number.isInteger(q) || q < 1 || q > 20) throw new Error('Invalid item in bag.');
    return { id, name: item.name, unit: item.unit, price: item.price, qty: q, total: item.price * q };
  });
  return { lines, total: lines.reduce((s, l) => s + l.total, 0) };
}

async function sendBrevo({ to, toName, subject, html }) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: process.env.SENDER_NAME || 'LINK', email: process.env.SENDER_EMAIL },
      to: [{ email: to, name: toName || to }],
      subject,
      htmlContent: html,
    }),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${await r.text()}`);
}

module.exports = { catalog, esc, rand, buildOrder, sendBrevo };
