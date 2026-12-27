require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const path = require('path');

/* ============================================================
 * Deliplus UK Store — Express + Stripe Checkout (GBP)
 * - Catalog loaded from products.json (single source of truth)
 * - Prices NEVER come from the client; amounts are integer pence
 * - Currency: GBP — UK-first storefront (deliplus.uk)
 * - Global shipping zones via Stripe shipping_options
 * ============================================================ */

const CURRENCY = 'gbp';

/* ---- Server-side catalog from products.json ---- */
const productsData = require('./products.json');
if (productsData.currency.toUpperCase() !== 'GBP') {
  console.error('FATAL: products.json currency must be GBP');
  process.exit(1);
}
const CATALOG = {};
for (const p of productsData.products) {
  // integrity check: pence field must equal retail x 100
  if (!Number.isInteger(p.stripeUnitAmountCents) || p.stripeUnitAmountCents !== Math.round(p.retailPrice * 100)) {
    console.error(`FATAL: id ${p.id} — stripeUnitAmountCents mismatch`);
    process.exit(1);
  }
  CATALOG[p.id] = p;
}

/* ---- Shipping zones & free-delivery threshold (SINGLE SOURCE OF TRUTH) ----
 * Rates: UK £4.95 · Europe £6.95 · Worldwide £10.95 — FREE delivery from £50 (all zones).
 * Amounts are integer pence. The client never sends a shipping value: the rate is
 * recomputed server-side from the cart subtotal and the delivery country.
 */
const SHIPPING = {
  zones: [
    { code: 'UK', name: 'UK', label: 'UK Standard Delivery', amountPence: 495, days: [2, 4], countries: ['GB'] },
    { code: 'EU', name: 'Europe', label: 'Europe Delivery', amountPence: 695, days: [5, 8], countries: ['IE', 'ES', 'PT', 'FR', 'DE', 'IT', 'NL', 'BE', 'LU', 'AT', 'GR', 'CH', 'SE', 'NO', 'DK', 'FI', 'PL', 'CZ', 'HU', 'RO', 'BG', 'HR', 'SK', 'SI', 'EE', 'LV', 'LT'] },
    { code: 'WW', name: 'Worldwide', label: 'Worldwide Delivery', amountPence: 1095, days: [8, 15], countries: null }
  ],
  freeThresholdPence: 5000, /* £50 */
  freeZones: ['UK', 'EU', 'WW'] /* ALL zones: free delivery from £50 worldwide */
};
const COUNTRY_HINTS = {
  GB: ['UNITED KINGDOM', 'UK', 'ENGLAND', 'SCOTLAND', 'WALES', 'NORTHERN IRELAND'],
  IE: ['IRELAND', 'EIRE'], ES: ['SPAIN', 'ESPA\u00d1A', 'ESPANA'], PT: ['PORTUGAL'], FR: ['FRANCE'],
  DE: ['GERMANY', 'DEUTSCHLAND'], IT: ['ITALY', 'ITALIA'], NL: ['NETHERLANDS'], BE: ['BELGIUM'],
  LU: ['LUXEMBOURG'], AT: ['AUSTRIA'], GR: ['GREECE'], CH: ['SWITZERLAND'], SE: ['SWEDEN'],
  NO: ['NORWAY'], DK: ['DENMARK'], FI: ['FINLAND'], PL: ['POLAND'], CZ: ['CZECH'], HU: ['HUNGARY'],
  RO: ['ROMANIA'], BG: ['BULGARIA'], HR: ['CROATIA'], SK: ['SLOVAKIA'], SI: ['SLOVENIA'],
  EE: ['ESTONIA'], LV: ['LATVIA'], LT: ['LITHUANIA'],
  US: ['UNITED STATES', 'USA'], CA: ['CANADA'], MX: ['MEXICO'], BR: ['BRAZIL'],
  AU: ['AUSTRALIA'], NZ: ['NEW ZEALAND'], JP: ['JAPAN'], KR: ['KOREA'], SG: ['SINGAPORE'],
  HK: ['HONG KONG'], AE: ['UNITED ARAB EMIRATES', 'DUBAI', 'UAE'], SA: ['SAUDI'], QA: ['QATAR'],
  IL: ['ISRAEL'], TR: ['TURKEY'], MA: ['MOROCCO'], ZA: ['SOUTH AFRICA'], IN: ['INDIA']
};
/* Destination country comes from the typed delivery address — a client-sent
 * country/zone/rate is never trusted. UK postcode regex wins first. */
function detectCountryFromAddress(text) {
  const a = String(text || '').toUpperCase();
  if (/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/.test(a)) return 'GB';
  for (const iso of Object.keys(COUNTRY_HINTS)) if (COUNTRY_HINTS[iso].some(n => a.includes(n))) return iso;
  return 'GB'; /* UK-first storefront default */
}
function computeShipping(countryCode, subtotalPence) {
  const cc = String(countryCode || 'GB').toUpperCase().trim();
  let zone = SHIPPING.zones.find(z => (z.countries || []).includes(cc));
  if (!zone) zone = SHIPPING.zones.find(z => z.code === 'WW');
  const free = SHIPPING.freeZones.includes(zone.code) && subtotalPence >= SHIPPING.freeThresholdPence;
  return {
    zone: zone.code, zoneName: zone.name, label: zone.label, days: zone.days,
    amountPence: free ? 0 : zone.amountPence,
    listPence: zone.amountPence,
    free,
    freeEligibleZone: SHIPPING.freeZones.includes(zone.code),
    thresholdPence: SHIPPING.freeThresholdPence
  };
}

const ALLOWED_COUNTRIES = [
  'GB', 'IE',
  'ES', 'PT', 'FR', 'DE', 'IT', 'NL', 'BE', 'LU', 'AT', 'GR', 'CH', 'SE', 'NO', 'DK', 'FI', 'PL', 'CZ', 'HU', 'RO', 'BG', 'HR', 'SK', 'SI', 'EE', 'LV', 'LT',
  'US', 'CA', 'MX', 'BR', 'AR', 'CL', 'CO', 'PE', 'UY', 'EC', 'DO', 'CR', 'PA',
  'AU', 'NZ', 'JP', 'KR', 'SG', 'HK', 'AE', 'SA', 'QA', 'IL', 'TR', 'MA', 'ZA', 'IN'
];

/* ---- Stripe init ---- */
const MOCK_STRIPE = process.env.MOCK_STRIPE === 'true';
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

if (!STRIPE_SECRET_KEY && !MOCK_STRIPE) {
  console.error('FATAL: STRIPE_SECRET_KEY is not set. Copy env.example to .env and add your key.');
  process.exit(1);
}
const stripe = MOCK_STRIPE ? null : require('stripe')(STRIPE_SECRET_KEY);

/* Adaptive-pricing-off client for GB-delivery sessions (API version that supports
 * the adaptive_pricing parameter): Stripe then shows GBP first — no currency
 * switcher, no 4% conversion fee. Non-GB deliveries keep the default client. */
const stripeAcacia = MOCK_STRIPE ? null : require('stripe')(STRIPE_SECRET_KEY, { apiVersion: '2024-11-20.acacia' });

const app = express();

/* Webhook must read the RAW body before express.json() — registered first */
const SEEN_EVENTS = new Set();   /* Stripe event-id dedupe: retries must not double-send emails */
app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  let event;
  const sig = req.headers['stripe-signature'];

  if (process.env.STRIPE_WEBHOOK_SECRET && !MOCK_STRIPE) {
    try {
      event = require('stripe').webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }
  } else {
    try { event = JSON.parse(req.body.toString()); } catch { return res.status(400).send('Invalid payload'); }
  }

  if (event.id) {
    if (SEEN_EVENTS.has(event.id)) { console.log('Duplicate Stripe event ignored:', event.id); return res.json({ received: true, duplicate: true }); }
    SEEN_EVENTS.add(event.id);
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const s = event.data.object;
      const m = s.metadata || {};
      console.log('✅ Payment completed:', s.id, '| Customer:', m.client_name, '| Total:', s.amount_total, s.currency);
      /* Order notification -> deliplus.uk@gmail.com (server-side FormSubmit relay).
       * The full order is ALWAYS logged, so nothing is lost if the relay fails. */
      (async () => {
        /* Pull REAL purchased products + shipping address from Stripe (source of truth) */
        let itemsText = '';
        let shipText = m.client_address || '';
        let firstImg = '';
        let firstPid = null;
        let firstProd = '';
        let lines = [];
        let addrObj = null;
        if (!MOCK_STRIPE) {
          try {
            const li = await stripe.checkout.sessions.listLineItems(s.id, { limit: 50 });
            itemsText = li.data.map(l => '  • ' + (l.description || 'Item') + ' × ' + l.quantity + ' — ' + ((l.amount_total || 0) / 100).toFixed(2) + ' ' + (s.currency || 'gbp').toUpperCase()).join('\n');
            lines = li.data.map(l => {
              const p = Object.values(CATALOG).find(c => c.name === (l.description || ''));
              return { name: (l.description || 'Item'), qty: l.quantity || 1, price: +((l.amount_total || 0) / 100).toFixed(2), image: p ? p.image : '', pid: p ? p.id : null, parts: (p && p.setItems) ? p.setItems.map(s => ({ name: s.name, price: s.price })) : null };
            });
            if (lines[0]) { firstImg = lines[0].image; firstPid = lines[0].pid; firstProd = lines[0].name; }
            const ship = (s.collected_information && s.collected_information.shipping_details) || null;
            if (ship && ship.address) {
              shipText = [ship.name, ship.address.line1, ship.address.line2, ship.address.city, ship.address.state, ship.address.postal_code, ship.address.country].filter(Boolean).join(', ');
            }
            addrObj = { name: ship.name || '', line1: ship.address.line1 || '', line2: ship.address.line2 || '', city: ship.address.city || '', state: ship.address.state || '', postal_code: ship.address.postal_code || '', country: ship.address.country || '' };
          } catch (e) { console.error('Line-item fetch failed (non-blocking):', e.message); }
        }
        const orderText = [
          'New order — ' + (s.id || ''),
          'Amount: ' + ((s.amount_total || 0) / 100).toFixed(2) + ' ' + (s.currency || 'gbp').toUpperCase(),
          'Payment status: ' + (s.payment_status || ''),
          '',
          'Customer: ' + [m.client_name, m.client_surname].filter(Boolean).join(' '),
          'Email: ' + (m.client_email || (s.customer_details && s.customer_details.email) || ''),
          'Phone: ' + (m.client_phone || (s.customer_details && s.customer_details.phone) || ''),
          'Shipping address: ' + shipText,
          '',
          itemsText ? 'Items:\n' + itemsText : 'Items: (see Stripe dashboard)',
          '',
          'Session: ' + s.id
        ].join('\n');
        /* Social-proof popup feed: REAL orders only (UK DMCC Act 2024 - no fabricated purchases) */
        try {
          const fsio = require('fs');
          const dataDir = path.join(__dirname, 'data');
          fsio.mkdirSync(dataDir, { recursive: true });
          const file = path.join(dataDir, 'recent-orders.json');
          let arr = [];
          try { arr = JSON.parse(fsio.readFileSync(file, 'utf8')); } catch (_) {}
          const firstName = String(m.client_name || '').trim().split(/\s+/)[0] || 'A customer';
          const parts = String(m.client_address || '').split(',').map(x => x.trim()).filter(Boolean);
          const isUkPost = t2 => /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(String(t2).trim());
          const skip = parts.filter(p2 => { const t = p2.replace(/\s+/g, ''); return !t || /^[0-9]/.test(t) || /^[A-Z]{2,3}$/.test(t) || isUkPost(p2); });
          const candidates = parts.filter(p2 => !skip.includes(p2));
          let cityFinal = (candidates.length ? candidates[candidates.length - 1] : '').toUpperCase().slice(0, 24);
          /* Postcode ended up as "city"? Resolve it to the real town via postcodes.io */
          if (isUkPost(cityFinal)) {
            try {
              const pr = await fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(cityFinal.replace(/\s+/g, '')));
              const pj = await pr.json();
              const town = pj && pj.result ? (pj.result.post_town || pj.result.admin_district) : null;
              if (town) cityFinal = String(town).toUpperCase().slice(0, 24);
            } catch (_) {}
          }
          arr.unshift({ ts: Date.now(), name: firstName, city: cityFinal, country: (addrObj && addrObj.country) || '', product: firstProd || 'a Deliplus product', pid: firstPid, image: firstImg,
            email: String(m.client_email || (s.customer_details && s.customer_details.email) || '').toLowerCase(),
            order: s.id || '',
            status: 'processing',          /* processing -> shipped (set by owner via admin endpoint) */
            tracking: '' });
          fsio.writeFileSync(file, JSON.stringify(arr.slice(0, 20), null, 1));
        } catch (e) { console.error('recent-orders save failed:', e.message); }
        try {
          const fsio2 = require('fs');
          const ofile = path.join(__dirname, 'data', 'orders.json');
          let oarr = [];
          try { oarr = JSON.parse(fsio2.readFileSync(ofile, 'utf8')); } catch (_) {}
          const oEmail = String(m.client_email || (s.customer_details && s.customer_details.email) || '').toLowerCase();
          const oParts = String(m.client_address || '').split(',').map(x => x.trim()).filter(Boolean);
          const oCity = (oParts.length > 1 ? oParts[oParts.length - 2] : (oParts[0] || '')).toUpperCase().slice(0, 20);
          oarr.unshift({ id: s.id, paymentIntent: s.payment_intent || '', receiptNumber: '', email: oEmail, phone: String(m.client_phone || (s.customer_details && s.customer_details.phone) || ''), addr: addrObj, name: String(m.client_name || '').trim().split(/\s+/)[0] || '', city: oCity, address: shipText, lines,
            amount: s.amount_total, currency: s.currency, paymentStatus: s.payment_status, shipped: false, ts: Date.now(), items: itemsText });
          fsio2.writeFileSync(ofile, JSON.stringify(oarr.slice(0, 500), null, 1));
        } catch (e) { console.error('orders save failed:', e.message); }
        try {
          const r = await fetch('https://formsubmit.co/ajax/deliplus.uk@gmail.com', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Origin': 'https://deliplus.uk' },
            body: JSON.stringify({
              _captcha: 'false',
              _subject: '🛒 New Deliplus UK order — ' + ((s.amount_total || 0) / 100).toFixed(2) + ' ' + (s.currency || 'gbp').toUpperCase() + ' — ' + s.id,
              _replyto: m.client_email || (s.customer_details && s.customer_details.email) || '',
              message: orderText
            })
          });
          const out = await r.json().catch(() => ({}));
          if (r.ok && (out.success === 'true' || out.success === true)) {
            console.log('📧 Order notification sent for', s.id);
          } else {
            console.error('FormSubmit error:', r.status, JSON.stringify(out));
            console.log('SAVED-FOR-MANUAL-PROCESSING:', orderText);
          }
        } catch (e) {
          console.error('Order notification fetch failed:', e.message);
          console.log('SAVED-FOR-MANUAL-PROCESSING:', orderText);
        }
      })();
      break;
    }
    case 'charge.succeeded': {
      const c = event.data.object;
      if (c.receipt_number && c.payment_intent) {
        try {
          const file = path.join(__dirname, 'data', 'orders.json');
          const arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
          const o = arr.find(x => x.id === c.payment_intent || x.paymentIntent === c.payment_intent);
          if (o && !o.receiptNumber) {
            o.receiptNumber = c.receipt_number;
            require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
            console.log('🧾 Receipt number stored:', c.receipt_number, '->', o.id);
          }
        } catch (_) {}
      }
      break;
    }
    default:
      console.log('Unhandled Stripe event:', event.type);
    case 'charge.refunded': {
      /* Refund completed -> mark the order refunded (no new refund is created here) */
      const ch = event.data.object;
      (async () => {
        try {
          const file = path.join(__dirname, 'data', 'orders.json');
          const arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
          const o = arr.find(x => x.paymentIntent === ch.payment_intent || x.refund_id === (ch.refunds && ch.refunds.data && ch.refunds.data[0] && ch.refunds.data[0].id));
          if (o && o.status === 'cancelled') {
            o.refund_status = 'succeeded';
            o.refundedAt = Date.now();
            require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
            console.log('💰 Refund confirmed via webhook:', o.id, o.refund_id);
          }
        } catch (e) { console.error('charge.refunded handler:', e.message); }
      })();
      break;
    }
    case 'refund.updated': {
      const rf = event.data.object;
      (async () => {
        try {
          const file = path.join(__dirname, 'data', 'orders.json');
          const arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
          const o = arr.find(x => x.refund_id === rf.id || x.paymentIntent === rf.payment_intent);
          if (o && o.status === 'cancelled') {
            o.refund_status = rf.status;
            if (rf.status === 'succeeded') o.refundedAt = Date.now();
            require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
            console.log('Refund status updated via webhook:', o.id, rf.id, rf.status);
          }
        } catch (e) { console.error('refund.updated handler:', e.message); }
      })();
      break;
    }
  }
  res.json({ received: true });
});

/* SEO: /?add=N deep links must not be crawlable URLs — 301 to the hash version.
 * Hash fragments are never indexed, so this clears GSC "Page with redirect"/duplicate reports. */
app.get('/', (req, res, next) => {
  const add = parseInt(req.query.add, 10);
  if (add > 0) return res.redirect(301, '/#add=' + add);
  next();
});

app.use(express.json());
require('./seo')(app, productsData.products, path.join(__dirname, 'public'));
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res, filePath) => { if (filePath.endsWith('.html') || filePath.includes('admin.js')) res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate'); } }));

/* ---- Order status lookup (privacy-safe) ----
 * Requires BOTH the customer email AND the order reference from their receipt/email.
 * Email alone returns nothing (an unknown email and a known one look identical).
 * Rate-limited per IP: 10 lookups / 10 minutes. Stripe secret key stays server-side. */
const STATUS_ATTEMPTS = new Map();   /* ip -> { count, reset } */
function statusRateLimited(ip) {
  const now = Date.now();
  let a = STATUS_ATTEMPTS.get(ip);
  if (!a || now > a.reset) { a = { count: 0, reset: now + 10 * 60 * 1000 }; STATUS_ATTEMPTS.set(ip, a); }
  a.count++;
  return a.count > 10;
}
function loadOrders() {
  try { return JSON.parse(require('fs').readFileSync(path.join(__dirname, 'data', 'recent-orders.json'), 'utf8')); } catch (_) { return []; }
}
/* Owner: mark an order shipped — /admin/set-shipped?secret=ADMIN_SECRET&order=cs_live_...&tracking=RM123 */
app.get('/admin/set-shipped', (req, res) => {
  if (!process.env.ADMIN_SECRET || req.query.secret !== process.env.ADMIN_SECRET) return res.status(403).json({ error: 'Forbidden' });
  const order = String(req.query.order || '');
  const tracking = String(req.query.tracking || '').slice(0, 40);
  const arr = loadOrders();
  const rec = arr.find(o => o.order === order);
  if (!rec) return res.status(404).json({ error: 'Order not found' });
  rec.status = 'shipped';
  rec.tracking = tracking;
  rec.shippedTs = Date.now();
  require('fs').writeFileSync(path.join(__dirname, 'data', 'recent-orders.json'), JSON.stringify(arr, null, 1));
  res.json({ ok: true, order: order, status: 'shipped', tracking: tracking });
});

/* Social-proof popup: recent REAL orders (anonymised: first name + city), last 48h */
const POSTCODE_TOWN_CACHE = new Map();
async function resolveCity(c) {
  const raw = String(c || '').trim();
  if (!/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(raw)) return raw;
  const key = raw.replace(/\s+/g, '').toUpperCase();
  if (POSTCODE_TOWN_CACHE.has(key)) return POSTCODE_TOWN_CACHE.get(key);
  try {
    const pr = await fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(key));
    const pj = await pr.json();
    const town = pj && pj.result ? (pj.result.post_town || pj.result.admin_district) : null;
    const out = town ? String(town).toUpperCase().slice(0, 24) : raw;
    POSTCODE_TOWN_CACHE.set(key, out);
    return out;
  } catch (_) { return raw; }
}
const COUNTRY_NAMES = { GB: 'United Kingdom', IE: 'Ireland', ES: 'Spain', FR: 'France', DE: 'Germany', IT: 'Italy', NL: 'Netherlands', BE: 'Belgium', PT: 'Portugal', AT: 'Austria', PL: 'Poland', SE: 'Sweden', FI: 'Finland', DK: 'Denmark', GR: 'Greece', NO: 'Norway', LT: 'Lithuania', LV: 'Latvia', EE: 'Estonia', US: 'United States', CA: 'Canada', AU: 'Australia', NZ: 'New Zealand', CH: 'Switzerland' };
app.get('/api/recent-orders', async (req, res) => {
  try {
    let arr = [];
    try { arr = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'data', 'recent-orders.json'), 'utf8')); } catch (_) {}
    /* country lookup for legacy rows: match the same order in orders.json (Stripe address) */
    let ordersIdx = {};
    let allOrders = [];
    try { allOrders = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'data', 'orders.json'), 'utf8')); ordersIdx = Object.fromEntries(allOrders.map(o => [o.id, o])); } catch (_) {}
    const cutoff = Date.now() - 48 * 3600 * 1000;
    /* Pool for the popup: recent feed rows + EVERY real paid order on file,
     * deduped by order id. Safe fields only — no email/phone/address/session id. */
    const seen = new Set();
    const pool = [];
    const push = o => { if (o && o.order && !seen.has(o.order)) { seen.add(o.order); pool.push(o); } };
    for (const o of arr.filter(x => x && x.ts >= cutoff).slice(0, 20)) {
      push({ ts: o.ts, product: o.product, pid: o.pid, image: o.image });
    }
    for (const o of allOrders) {
      if (!o || o.paymentStatus === 'refunded' || o.status === 'cancelled') continue;
      const line = (o.lines && o.lines[0]) || null;
      const cc = o.addr ? String(o.addr.country || '').toUpperCase() : '';
      push({ order: o.id, ts: o.ts, product: line ? line.name : (String(o.items || '').split(';')[0].trim() || 'a Deliplus product'), pid: line ? line.pid : null, image: line ? line.image : '' });
    }
    res.json(pool.slice(0, 20));
  } catch (_) { res.json([]); }
});

/* Owner: mark an order shipped — /admin/set-shipped?secret=ADMIN_SECRET&order=cs_live_...&tracking=RM123 */
app.get('/admin/set-shipped', (req, res) => {
  if (!process.env.ADMIN_SECRET || req.query.secret !== process.env.ADMIN_SECRET) return res.status(403).json({ error: 'Forbidden' });
  const order = String(req.query.order || '');
  const tracking = String(req.query.tracking || '').slice(0, 40);
  const arr = loadOrders();
  const rec = arr.find(o => o.order === order);
  if (!rec) return res.status(404).json({ error: 'Order not found' });
  rec.status = 'shipped';
  rec.tracking = tracking;
  rec.shippedTs = Date.now();
  require('fs').writeFileSync(path.join(__dirname, 'data', 'recent-orders.json'), JSON.stringify(arr, null, 1));
  res.json({ ok: true, order: order, status: 'shipped', tracking: tracking });
});


/* ---- Order status lookup: email + order reference required together (no email-only enumeration).
 * Rate-limited per IP; Stripe is queried ONLY here, server-side; secret key never leaves the server. ---- */
const LOOKUP_HITS = new Map();
function lookupAllowed(ip) {
  const now = Date.now(), win = 3600 * 1000, max = 20;
  const arr = (LOOKUP_HITS.get(ip) || []).filter(t => now - t < win);
  if (arr.length >= max) return false;
  arr.push(now); LOOKUP_HITS.set(ip, arr);
  return true;
}
const GENERIC_NOT_FOUND = 'No order found for these details. Check your order reference (DP-… or receipt number like 1223-8742) and the email you used at checkout.';
app.post('/api/order-status', express.json(), async (req, res) => {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'ip');
  if (!lookupAllowed(ip)) return res.status(429).json({ error: 'Too many attempts. Please try again in an hour.' });
  let ref = String((req.body || {}).orderId || '').trim();
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  /* Customers know the RECEIPT number from the Stripe receipt email (e.g. "#1223-8742").
   * Normalise: strip a leading "Receipt", "#" and spaces. cs_… session references still work. */
  ref = ref.replace(/^receipt/i, '').replace(/#/g, '').replace(/\s+/g, '');
  const isSessionId = /^cs_(test|live)_[A-Za-z0-9]+$/.test(ref);
  const isReceipt = /^\d{3,4}-\d{4,6}$/.test(ref);
  const isDpRef = /^DP-[A-Z0-9]{6,10}$/.test(ref);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || (!isSessionId && !isReceipt && !isDpRef))
    return res.status(400).json({ error: 'Enter your order reference (the DP- number from the site, or the receipt number like 1223-8742 from your receipt email) and the email you used at checkout.' });
  const matchEmail = e => e && String(e).toLowerCase() === email;
  const readFile = () => { try { return JSON.parse(require('fs').readFileSync(path.join(__dirname, 'data', 'orders.json'), 'utf8')); } catch (_) { return []; } };
  const saveFile = arr => { try { require('fs').writeFileSync(path.join(__dirname, 'data', 'orders.json'), JSON.stringify(arr, null, 1)); } catch (_) {} };
  const publicView = o => {
    const cancelled = o.status === 'cancelled' || !!o.refund_id;
    const cur = String(o.refund_currency || 'gbp').toUpperCase();
    const sym = cur === 'GBP' ? '£' : cur + ' ';
    let refundLine = '';
    if (cancelled) {
      if (o.refundSkipped && o.refund_amount == null) refundLine = 'No payment was taken for this order.';
      else if (o.refund_amount != null) refundLine = (o.refund_status && o.refund_status !== 'succeeded')
        ? 'Refund of ' + sym + (o.refund_amount / 100).toFixed(2) + ' is being processed.'
        : 'Refund of ' + sym + (o.refund_amount / 100).toFixed(2) + ' issued to your original payment method.';
    }
    const shipped = !cancelled && o.shipped;
    return { found: true, order: {
      reference: o.receiptNumber ? '#' + o.receiptNumber : ('DP-' + String(o.id).slice(-8).toUpperCase()),
      status: cancelled ? 'Cancelled' : (shipped ? 'Shipped — on its way to you' : 'Order confirmed — preparing for dispatch'),
      refundLine,
      shippedAt: shipped && o.shipped_at ? new Date(o.shipped_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '',
      carrier: shipped ? (o.carrier === 'royal-mail' ? 'Royal Mail' : (o.carrier ? 'Correos' : '')) : '',
      tracking: shipped ? (o.tracking || '') : '',
      trackingUrl: shipped && o.tracking ? trackingUrl(o.carrier, o.tracking) : '',
      placedAt: new Date(o.ts).toISOString().slice(0, 10),
      total: o.amount ? (o.amount / 100).toFixed(2) + ' ' + String(o.currency || 'gbp').toUpperCase() : '',
      lines: o.lines || [],
      address: o.address || '',
      city: o.city || ''
    } };
  };
  try {
    const oarr = readFile();
    const dpOf = x => 'DP-' + String(x.id).slice(-8).toUpperCase();
    const o = oarr.find(x => (x.receiptNumber && x.receiptNumber === ref) || x.id === ref || (isDpRef && dpOf(x) === ref));
    if (o) {
      if (!matchEmail(o.email)) return res.status(404).json({ error: GENERIC_NOT_FOUND });
      /* Backfill once: older orders stored before lines/address were added */
      if ((!o.lines || !o.lines.length || !o.address) && !MOCK_STRIPE) {
        try {
          const sid = /^cs_/.test(o.id) ? o.id : null;
          const sess = sid ? await stripe.checkout.sessions.retrieve(sid) : await stripe.checkout.sessions.retrieve(o.id);
          const li = await stripe.checkout.sessions.listLineItems(sess.id, { limit: 10 });
          o.lines = li.data.map(l => {
            const p = Object.values(CATALOG).find(c => c.name === (l.description || ''));
            return { name: (l.description || 'Item'), qty: l.quantity || 1, price: +((l.amount_total || 0) / 100).toFixed(2), image: p ? p.image : '', pid: p ? p.id : null, parts: (p && p.setItems) ? p.setItems.map(s => ({ name: s.name, price: s.price })) : null };
          });
          if (!o.items) o.items = li.data.map(l => (l.description || 'Item') + ' \u00d7 ' + l.quantity).join('; ');
          const shp = (sess.collected_information && sess.collected_information.shipping_details) || null;
          if (!o.address) o.address = shp && shp.address ? [shp.name, shp.address.line1, shp.address.line2, shp.address.city, shp.address.state, shp.address.postal_code, shp.address.country].filter(Boolean).join(', ') : ((sess.metadata && sess.metadata.client_address) || '');
          if (!o.receiptNumber && sess.id === o.id) {
            const chl = await stripe.charges.list({ payment_intent: sess.payment_intent, limit: 1 });
            if (chl.data[0] && chl.data[0].receipt_number) o.receiptNumber = chl.data[0].receipt_number;
          }
          saveFile(oarr);
        } catch (_) {}
      }
      return res.json(publicView(o));
    }
  } catch (_) {}
  if (MOCK_STRIPE) return res.status(404).json({ error: GENERIC_NOT_FOUND });
  try {
    if (isSessionId) {
      const s = await stripe.checkout.sessions.retrieve(ref);
      const sessEmail = (s.metadata && s.metadata.client_email) || (s.customer_details && s.customer_details.email) || '';
      if (s.payment_status !== 'paid' || !matchEmail(sessEmail)) return res.status(404).json({ error: GENERIC_NOT_FOUND });
      let items2 = ''; let lines2 = [];
      try {
        const li = await stripe.checkout.sessions.listLineItems(ref, { limit: 10 });
        items2 = li.data.map(l => (l.description || 'Item') + ' \u00d7 ' + l.quantity).join('; ');
        lines2 = li.data.map(l => {
          const p = Object.values(CATALOG).find(c => c.name === (l.description || ''));
          return { name: (l.description || 'Item'), qty: l.quantity || 1, price: +((l.amount_total || 0) / 100).toFixed(2), image: p ? p.image : '', pid: p ? p.id : null, parts: (p && p.setItems) ? p.setItems.map(s => ({ name: s.name, price: s.price })) : null };
        });
      } catch (_) {}
      const shipA = (s.collected_information && s.collected_information.shipping_details) || null;
      const addrA = shipA && shipA.address ? [shipA.name, shipA.address.line1, shipA.address.line2, shipA.address.city, shipA.address.state, shipA.address.postal_code, shipA.address.country].filter(Boolean).join(', ') : ((s.metadata && s.metadata.client_address) || '');
      const rec = { id: s.id, paymentIntent: s.payment_intent || '', receiptNumber: '', email: String(sessEmail).toLowerCase(), name: ((s.metadata && s.metadata.client_name) || '').split(/\s+/)[0] || '', city: '', address: addrA, lines: lines2, amount: s.amount_total, currency: s.currency, paymentStatus: s.payment_status, shipped: false, ts: (s.created || Math.floor(Date.now() / 1000)) * 1000, items: items2 };
      const arr = readFile();
      if (!arr.some(x => x.id === rec.id)) { arr.unshift(rec); saveFile(arr); }
      return res.json(publicView(rec));
    }
    /* Receipt number: Stripe cannot search charges by receipt_number, so scan recent
     * charges and match locally, then resolve the checkout session. */
    const charges = await stripe.charges.list({ limit: 100 });
    const ch = charges.data.find(c => c.receipt_number && c.receipt_number === ref);
    if (!ch) return res.status(404).json({ error: GENERIC_NOT_FOUND });
    const sl = await stripe.checkout.sessions.list({ payment_intent: ch.payment_intent, limit: 1 });
    const sess = sl.data && sl.data[0];
    const sessEmail = sess ? ((sess.metadata && sess.metadata.client_email) || (sess.customer_details && sess.customer_details.email) || '') : ((ch.billing_details && ch.billing_details.email) || '');
    if (!matchEmail(sessEmail)) return res.status(404).json({ error: GENERIC_NOT_FOUND });
    let items2 = ''; let lines2 = [];
    if (sess) {
      try {
        const li = await stripe.checkout.sessions.listLineItems(sess.id, { limit: 10 });
        items2 = li.data.map(l => (l.description || 'Item') + ' \u00d7 ' + l.quantity).join('; ');
        lines2 = li.data.map(l => {
          const p = Object.values(CATALOG).find(c => c.name === (l.description || ''));
          return { name: (l.description || 'Item'), qty: l.quantity || 1, price: +((l.amount_total || 0) / 100).toFixed(2), image: p ? p.image : '', pid: p ? p.id : null, parts: (p && p.setItems) ? p.setItems.map(s => ({ name: s.name, price: s.price })) : null };
        });
      } catch (_) {}
    }
    const shipB = sess ? ((sess.collected_information && sess.collected_information.shipping_details) || null) : null;
    const addrB = shipB && shipB.address ? [shipB.name, shipB.address.line1, shipB.address.line2, shipB.address.city, shipB.address.state, shipB.address.postal_code, shipB.address.country].filter(Boolean).join(', ') : (sess && sess.metadata ? (sess.metadata.client_address || '') : '');
    const rec = { id: sess ? sess.id : ch.payment_intent, paymentIntent: ch.payment_intent, receiptNumber: ch.receipt_number, email: String(sessEmail).toLowerCase(), name: sess && sess.metadata ? ((sess.metadata.client_name || '').split(/\s+/)[0] || '') : '', city: '', address: addrB, lines: lines2, amount: ch.amount, currency: ch.currency, paymentStatus: 'paid', shipped: false, ts: (sess && sess.created ? sess.created * 1000 : ch.created * 1000), items: items2 };
    if (sess) {
      const arr = readFile();
      const ex = arr.find(x => x.id === rec.id);
      if (!ex) { arr.unshift(rec); saveFile(arr); }
      else if (!ex.receiptNumber) { ex.receiptNumber = ch.receipt_number; saveFile(arr); }
    }
    return res.json(publicView(rec));
  } catch (_) { return res.status(404).json({ error: GENERIC_NOT_FOUND }); }
});

/* Owner: mark an order shipped (X-Admin-Token header must equal ADMIN_TOKEN in .env) */
app.post('/api/admin/mark-shipped', express.json(), (req, res) => {
  if (!process.env.ADMIN_TOKEN || req.get('x-admin-token') !== process.env.ADMIN_TOKEN) return res.status(403).json({ error: 'Forbidden' });
  const orderId = String((req.body || {}).orderId || '');
  try {
    const file = path.join(__dirname, 'data', 'orders.json');
    const oarr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    const o = oarr.find(x => x.id === orderId);
    if (!o) return res.status(404).json({ error: 'Order not found' });
    o.shipped = true;
    require('fs').writeFileSync(file, JSON.stringify(oarr, null, 1));
    res.json({ ok: true, order: orderId, status: 'shipped' });
  } catch (e) { res.status(500).json({ error: 'Failed to update' }); }
});

/* Public catalog — the browser never sends prices, only ids + quantities */
app.get('/api/products', (req, res) => {
  res.json(productsData.products.map(p => ({
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.retailPrice,          // display price in GBP
    currency: 'gbp',
    image: p.image
  })));
});

/* ---- Conversion tracking: read-only session lookup + tag config ----
 * Success page asks the SERVER for the real order value/currency (never URL params).
 * REPORTED_SESSIONS = server-side "already fired" flag so a purchase is
 * recorded only once even if the customer reloads the success page. */
const REPORTED_SESSIONS = new Set();
app.get('/api/tracking-config', (req, res) => {
  res.json({
    ga4: process.env.GA4_MEASUREMENT_ID || '',
    ads: process.env.GOOGLE_ADS_ID || '',            // e.g. AW-XXXXXXXXX
    ads_label: process.env.GOOGLE_ADS_PURCHASE_LABEL || '' // e.g. AbC-D_efG...
  });
});
app.get('/api/checkout-session/:id', async (req, res) => {
  try {
    const sid = req.params.id;
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) return res.status(400).json({ error: 'Invalid session id' });
    if (MOCK_STRIPE) {
      const first = !REPORTED_SESSIONS.has(sid); /* latch consumed only by /api/conversion-confirm */
      return res.json({ transaction_id: sid, value: 11.88, currency: 'gbp', recorded_once: first,
        items: [{ item_id: '1', item_name: 'Mock product (MOCK_STRIPE)', price: 11.88, quantity: 1 }] });
    }
    const s = await stripe.checkout.sessions.retrieve(sid);
    if (s.payment_status !== 'paid') return res.status(404).json({ error: 'Session not paid' });
    const first = !REPORTED_SESSIONS.has(s.id); /* latch consumed only by /api/conversion-confirm */
    const li = await stripe.checkout.sessions.listLineItems(sid, { limit: 50 });
    res.json({
      transaction_id: s.id,
      value: +(s.amount_total / 100).toFixed(2),   // order total incl. shipping, in GBP
      currency: s.currency,
      recorded_once: first,
      items: li.data.map(l => ({ item_id: String((l.price && l.price.product) || l.description || ''), item_name: l.description || '', price: +(((l.price && l.price.unit_amount != null) ? l.price.unit_amount : (l.quantity ? l.amount_total / l.quantity : l.amount_total)) / 100).toFixed(2), quantity: l.quantity }))
    });
  } catch (err) {
    res.status(404).json({ error: 'Session not found' });
  }
});

/* Conversion latch is consumed ONLY here — after the client has actually sent
 * the gtag conversion. A plain read of /api/checkout-session must not burn it,
 * otherwise any interruption between fetch and gtag send loses the conversion. */
app.post('/api/conversion-confirm/:id', (req, res) => {
  const sid = String(req.params.id || '');
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) return res.status(400).json({ error: 'Invalid session id' });
  REPORTED_SESSIONS.add(sid);
  res.json({ ok: true });
});

app.post('/create-checkout-session', async (req, res) => {
  try {
    const { cart, customer } = req.body || {};

    if (!Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }
    if (!customer || !customer.name || !customer.surname || !customer.email || !customer.phone || !customer.address) {
      return res.status(400).json({ error: 'Missing customer details (name, surname, email, phone or address).' });
    }

    /* Build line items ONLY from the trusted server-side catalog */
    const line_items = [];
    for (const item of cart) {
      const product = CATALOG[item.id];
      if (!product) return res.status(400).json({ error: `Unknown product: ${item.id}` });

      const qty = parseInt(item.qty, 10);
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
        return res.status(400).json({ error: `Invalid quantity for product ${item.id}.` });
      }

      line_items.push({
        price_data: {
          currency: CURRENCY,
          product_data: { name: product.name, images: [product.image.startsWith('http') ? product.image : (process.env.BASE_URL || 'https://deliplus.uk').replace(/\/$/, '') + product.image] },
          unit_amount: product.stripeUnitAmountCents, // integer pence, GBP
        },
        quantity: qty,
      });
    }

    /* ---- Mock mode (MOCK_STRIPE=true) for local testing without keys ---- */
    if (MOCK_STRIPE) {
      const total = line_items.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
      console.warn('⚠️  MOCK_STRIPE=true — returning a simulated session (no real charge).');
      const origin = process.env.BASE_URL || req.headers.origin || `http://localhost:${process.env.PORT || 3000}`;
      return res.json({ url: `${origin}/success.html?mock=true`, mock: true, computed_total_cents: total });
    }

    const origin = process.env.BASE_URL || req.headers.origin || `http://localhost:${process.env.PORT || 3000}`;

    const deliveryCountry = detectCountryFromAddress(customer.address || '');
    const session = await (deliveryCountry === 'GB' && stripeAcacia ? stripeAcacia : stripe).checkout.sessions.create({
      mode: 'payment',
      ...(deliveryCountry === 'GB' && stripeAcacia ? { adaptive_pricing: { enabled: false } } : {}),
      line_items,
      /* Shipping charged per zone from cart subtotal + delivery country (server-computed) */
      shipping_options: [(() => {
        const subtotalPence = line_items.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
        const ship = computeShipping(detectCountryFromAddress(customer.address), subtotalPence);
        return {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: { amount: ship.amountPence, currency: CURRENCY },
            display_name: (ship.free ? 'FREE ' : '') + ship.label + ' (' + ship.days[0] + '\u2013' + ship.days[1] + ' business days)' + (ship.free ? ' \u2014 order over \u00a350, free delivery' : ''),
            delivery_estimate: { minimum: { unit: 'business_day', value: ship.days[0] }, maximum: { unit: 'business_day', value: ship.days[1] } }
          }
        };
      })()],
      shipping_address_collection: { allowed_countries: ALLOWED_COUNTRIES },
      phone_number_collection: { enabled: true },
      customer_email: customer.email,
      payment_intent_data: { receipt_email: customer.email },   // Stripe emails the payment receipt to the customer automatically
      success_url: `${origin}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?canceled=true`,
      metadata: {
        client_name: customer.name,
        client_surname: customer.surname,
        client_email: customer.email,
        client_phone: customer.phone,
        client_address: customer.address
      }
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error('Error creating Stripe session:', error.message);
    res.status(500).json({ error: 'Could not start the payment. Please try again.' });
  }
});

const PORT = process.env.PORT || 3000;

/* ============================ ADMIN PANEL ============================
 * Login: ADMIN_USER + scrypt hash of ADMIN_PASS in .env (never in git).
 * Session: random token in httpOnly cookie + in-memory session map.
 * Writes go to data/orders.json — the same store the public lookup reads. */
const ADMIN_USER = process.env.ADMIN_USER || '';
const ADMIN_PASS_HASH = process.env.ADMIN_PASS_HASH || '';   // scrypt: salt:hex
const ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || '';
const ADMIN_SESSIONS = new Map();   // token -> expiry (ms)
const LOGIN_HITS = new Map();       // ip -> [timestamps]

function loginAllowed(ip) {
  const now = Date.now(), win = 15 * 60 * 1000, max = 5;
  const arr = (LOGIN_HITS.get(ip) || []).filter(t => now - t < win);
  if (arr.length >= max) return false;
  arr.push(now); LOGIN_HITS.set(ip, arr);
  return true;
}
function checkPass(pass) {
  if (!ADMIN_PASS_HASH || !ADMIN_PASS_HASH.includes(':')) return false;
  const [salt, hash] = ADMIN_PASS_HASH.split(':');
  const test = crypto.scryptSync(String(pass), salt, 64).toString('hex');
  return test.length === hash.length && crypto.timingSafeEqual(Buffer.from(test), Buffer.from(hash));
}
function adminAuthed(req) {
  const cookies = String(req.headers.cookie || '');
  const m = cookies.match(/dp_admin=([A-Za-z0-9_-]+)/);
  if (!m || !ADMIN_SESSION_SECRET) return false;
  const exp = ADMIN_SESSIONS.get(m[1]);
  if (!exp || exp < Date.now()) { ADMIN_SESSIONS.delete(m[1]); return false; }
  return true;
}

app.get('/admin', (req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.type('html').send(`<!DOCTYPE html>
<html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>Админ-панель | Deliplus UK</title>
<style>
body{font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;margin:0;background:#f8fafc;color:#1f2937}
.wrap{max-width:64rem;margin:2rem auto;padding:0 1rem}
h1{color:#047857;font-size:1.4rem}
input,select{width:100%;padding:.7rem;border:1px solid #e2e8f0;border-radius:.7rem;margin-bottom:.7rem;font-size:.9rem;box-sizing:border-box}
button{background:#047857;color:#fff;border:0;border-radius:.7rem;padding:.7rem 1.2rem;font-weight:700;cursor:pointer}
button:hover{background:#006838}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:1rem;padding:1.2rem;margin-bottom:1rem}
.muted{color:#6b7280;font-size:.78rem}
.err{color:#dc2626;font-size:.85rem;margin:.5rem 0}
.ok{color:#047857;font-size:.85rem;margin:.5rem 0}
table{width:100%;border-collapse:collapse;font-size:.82rem}
th,td{text-align:left;padding:.5rem;border-bottom:1px solid #eef2f7;vertical-align:top}
.row{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap}
.pill{background:#d1fae5;color:#065f46;border-radius:.5rem;padding:.15rem .5rem;font-size:.72rem;font-weight:700}
.pill.s{background:#fef3c7;color:#92400e}.pill.c{background:#fee2e2;color:#991b1b}.cerr{background:#fee2e2;color:#991b1b;border:1px solid #fecaca;border-radius:.5rem;padding:.5rem .6rem;margin:.4rem 0;font-size:.78rem;line-height:1.4}.modal-bg{position:fixed;inset:0;background:rgba(15,23,42,.5);display:none;align-items:center;justify-content:center;z-index:99}.modal-box{background:#fff;border-radius:1rem;max-width:26rem;width:92%;padding:1.2rem;box-shadow:0 20px 40px rgba(0,0,0,.25)}.lines{margin:.5rem 0}.line{display:flex;align-items:center;gap:.5rem;padding:.25rem 0;font-size:.82rem}.line img{width:2.4rem;height:2.4rem;object-fit:contain;border:1px solid #eef2f7;border-radius:.4rem;background:#fff}.line b{margin-left:auto}
#logout{background:#e2e8f0;color:#1f2937}
</style></head><body><div class="wrap">
<div id="login-view">
<h1>Панель администратора — Deliplus UK</h1>
<div class="card" style="max-width:24rem">
<input id="u" placeholder="Логин" autocomplete="username">
<input id="p" type="password" placeholder="Пароль" autocomplete="current-password">
<button onclick="login()">Войти</button>
<div id="login-msg"></div>
</div></div>
<div id="panel-view" style="display:none">
<div class="row" style="justify-content:space-between"><h1>Заказы</h1>
<button id="logout" onclick="logout()">Выйти</button></div>
<div class="row" style="margin:.8rem 0"><button id="tab-orders" onclick="showTab('orders')">Заказы</button><button id="tab-business" onclick="showTab('business')" style="background:#e2e8f0;color:#1f2937">Бизнес</button><button id="tab-stats" onclick="showTab('stats')" style="background:#e2e8f0;color:#1f2937">Статистика</button></div>
<div id="view-orders"><input id="q" placeholder="Поиск: номер заказа (cs_…) или e-mail" oninput="render()">
<div id="orders"></div>
<p class="muted">Статусы: «Подтверждён — готовится к отправке» клиент видит как <em>Order confirmed — preparing for dispatch</em>; «Отправлен» — как <em>Shipped — on its way to you</em>.</p>
</div>
<div id="view-business" style="display:none">
<h2 style="color:#047857;font-size:1.1rem">Бизнес — прибыль</h2>
<div class="row" style="margin:.8rem 0"><label>С <input type="date" id="biz-from" style="max-width:10rem"></label><label>По <input type="date" id="biz-to" style="max-width:10rem"></label><button onclick="loadBiz()">Обновить</button></div>
<div class="row" id="biz-cards"></div>
<div class="card"><strong>Настройки затрат</strong>
<div class="row" style="margin-top:.5rem"><label>Доставка по умолчанию, £<input type="number" step="0.01" min="0" id="set-delivery" style="max-width:7rem"></label><label>Курс EUR→GBP<input type="number" step="0.001" min="0" id="set-fx" style="max-width:6rem"></label><button onclick="saveBizSettings()">Сохранить</button><button style="background:#e2e8f0;color:#1f2937" onclick="bulkCosts()">Автозаполнение закупочных (закупка EUR × курс)</button></div>
<p class="muted">Доставка по умолчанию — сколько вы платите перевозчику за заказ (можно переопределить у каждого заказа). Закупочная цена — за единицу товара; автозаполнение берёт закупочную базу EUR × курс, далее цену можно править вручную.</p>
</div>
<div class="card"><strong>Закупочные цены товаров</strong>
<input id="cost-q" placeholder="Поиск товара по названию" oninput="renderCosts()">
<div id="costs" style="max-height:24rem;overflow-y:auto"></div>
</div>
<div class="card"><strong>Прибыль по заказам</strong><div style="overflow-x:auto"><table id="biz-table"></table></div>
<p class="muted">Выручка включает доставку, оплаченную покупателем. Прибыль = выручка − закупка − доставка (ваша, перевозчику) − комиссия Stripe. Заказы с неизвестными затратами помечены ⚠ и не входят в «точную» прибыль.</p>
</div>
</div>
<div id="view-stats" style="display:none">
<h2 style="color:#047857;font-size:1.1rem">Статистика событий</h2>
<div class="row" id="stat-cards" style="margin:.8rem 0"></div>
<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><strong>По дням</strong><button onclick="loadStats()">Обновить</button></div><div style="overflow-x:auto"><table id="stat-table"></table></div>
<p class="muted">Часовой пояс — UTC (дата события = дата по серверу). Счётчик работает с 13 декабря 2026: считаются клики «Add to basket» и добавления в вишлист; снятие сердечка не считается. Клик по товару общий для обоих типов — у товара с 2 кликами один из них может быть вишлистом.</p>
</div>
</div></div>
<div id="cancel-modal" class="modal-bg" onclick="if(event.target===this)this.style.display='none'">
<div class="modal-box">
<h3 style="color:#991b1b;margin:0 0 .6rem;font-size:1.05rem">Отмена заказа и возврат</h3>
<p id="cm-text" style="font-size:.92rem;margin:0 0 .5rem"></p>
<p id="cm-warn" style="color:#b45309;font-size:.85rem;margin:0 0 .5rem;display:none"></p>
<p class="muted" style="margin:0 0 1rem">Возврат нельзя отменить.</p>
<div class="row" style="justify-content:flex-end">
<button id="cm-no" onclick="confirmCancelNo()" style="background:#e2e8f0;color:#1f2937">Нет, оставить</button>
<button id="cm-yes" onclick="confirmCancelYes()" style="background:#b91c1c">Да, отменить и вернуть деньги</button>
</div></div></div>
<script src="/admin.js?v=11" defer></script></body></html>`);
});

app.post('/admin/api/login', express.json(), (req, res) => {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'ip');
  if (!loginAllowed(ip)) return res.status(429).json({ error: 'Слишком много попыток. Попробуйте через 15 минут.' });
  const { user, pass } = req.body || {};
  if (!ADMIN_USER || !checkPass(pass) || String(user) !== ADMIN_USER)
    return res.status(401).json({ error: 'Неверный логин или пароль' });
  const token = crypto.randomBytes(32).toString('hex');
  ADMIN_SESSIONS.set(token, Date.now() + 12 * 3600 * 1000);
  res.setHeader('Set-Cookie', `dp_admin=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
  res.json({ ok: true });
});
app.post('/admin/api/logout', (req, res) => {
  const m = String(req.headers.cookie || '').match(/dp_admin=([A-Za-z0-9_-]+)/);
  if (m) ADMIN_SESSIONS.delete(m[1]);
  res.setHeader('Set-Cookie', 'dp_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/admin/api/orders', async (req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const arr = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'data', 'orders.json'), 'utf8'));
    /* Backfill: older orders may miss full address / phone — fetch once from Stripe */
    let dirty = false;
    if (!MOCK_STRIPE) {
      for (const o of arr) {
        if ((!o.address || !o.addr || !o.phone || !o.lines || !o.lines.length || !o.items) && /^cs_/.test(String(o.id))) {
          try {
            const sess = await stripe.checkout.sessions.retrieve(o.id);
            const shp = (sess.collected_information && sess.collected_information.shipping_details) || null;
            if (shp && shp.address) {
              o.addr = { name: shp.name || '', line1: shp.address.line1 || '', line2: shp.address.line2 || '', city: shp.address.city || '', state: shp.address.state || '', postal_code: shp.address.postal_code || '', country: shp.address.country || '' };
              o.address = [o.addr.name, o.addr.line1, o.addr.line2, o.addr.city, o.addr.state, o.addr.postal_code, o.addr.country].filter(Boolean).join(', ');
            } else if (!o.address && sess.metadata) {
              o.address = sess.metadata.client_address || '';
            }
            if (!o.phone) o.phone = String((sess.metadata && sess.metadata.client_phone) || (sess.customer_details && sess.customer_details.phone) || '');
            if ((!o.lines || !o.lines.length || !o.items) && o.id === sess.id) {
              try {
                const li = await stripe.checkout.sessions.listLineItems(sess.id, { limit: 50 });
                o.lines = li.data.map(l => {
                  const p = Object.values(CATALOG).find(c => c.name === (l.description || ''));
                  return { name: (l.description || 'Item'), qty: l.quantity || 1, price: +((l.amount_total || 0) / 100).toFixed(2), image: p ? p.image : '', pid: p ? p.id : null, parts: (p && p.setItems) ? p.setItems.map(s => ({ name: s.name, price: s.price })) : null };
                });
                if (!o.items) o.items = li.data.map(l => (l.description || 'Item') + ' \u00d7 ' + l.quantity).join('; ');
              } catch (_) {}
            }
            if (!o.receiptNumber && sess.payment_intent) {
              try {
                const chl = await stripe.charges.list({ payment_intent: sess.payment_intent, limit: 1 });
                if (chl.data[0] && chl.data[0].receipt_number) o.receiptNumber = chl.data[0].receipt_number;
              } catch (_) {}
            }
            dirty = true;
          } catch (e) { break; }
        }
      }
      if (dirty) { try { require('fs').writeFileSync(path.join(__dirname, 'data', 'orders.json'), JSON.stringify(arr, null, 1)); } catch (_) {} }
    }
    res.json(arr.map(o => ({ id: o.id, orderNo: o.receiptNumber ? '#' + o.receiptNumber : ('DP-' + String(o.id).slice(-8).toUpperCase()), email: o.email, name: o.name, city: o.city, address: o.address || '', phone: o.phone || '', addr: o.addr || null, amount: o.amount, currency: o.currency, items: o.items, lines: o.lines || [], tracking: o.tracking || '', shipped: !!o.shipped, status: o.status || null, refund_id: o.refund_id || null, refund_status: o.refund_status || null, refund_amount: o.refund_amount != null ? o.refund_amount : null, refund_currency: o.refund_currency || null, cancel_error: o.cancel_error || null, cancel_error_at: o.cancel_error_at || null, shipped_at: o.shipped_at || null, carrier: o.carrier || null, ts: o.ts })));
  } catch (_) { res.json([]); }
});
/* ---- Business tab: profit = revenue - purchase cost - delivery - Stripe fee ---- */
const SETTINGS_FILE = path.join(__dirname, 'data', 'settings.json');
const fmt2 = n => Math.round(n * 100) / 100;
const loadSettings = () => { try { return JSON.parse(require('fs').readFileSync(SETTINGS_FILE, 'utf8')); } catch (_) { return {}; } };
const saveSettingsF = s => { try { require('fs').mkdirSync(path.join(__dirname, 'data'), { recursive: true }); require('fs').writeFileSync(SETTINGS_FILE, JSON.stringify(s, null, 1)); } catch (_) {} };

app.get('/admin/api/business', async (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  const st = Object.assign({ defaultDeliveryCostGbp: null, fxRate: 0.87 }, loadSettings());
  const from = req.query.from ? new Date(String(req.query.from) + 'T00:00:00Z').getTime() : 0;
  const to = req.query.to ? new Date(String(req.query.to) + 'T23:59:59Z').getTime() : Infinity;
  let oarr = [];
  try { oarr = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'data', 'orders.json'), 'utf8')); } catch (_) {}
  const rows = [];
  let dirty = false;
  for (const o of oarr) {
    const ts = o.ts || 0;
    if (ts < from || ts > to) continue;
    if (o.paymentStatus && o.paymentStatus !== 'paid') continue; /* exclude unpaid/refunded */
    const revenue = o.amount != null ? o.amount / 100 : null;
    /* purchase cost from line items (unit cost = product.costGbp, editable in admin) */
    let itemsCost = 0; let costKnown = (o.lines || []).length > 0;
    for (const l of (o.lines || [])) {
      const p = (l.pid != null && CATALOG[l.pid]) ? CATALOG[l.pid] : Object.values(CATALOG).find(c => c.name === (l.name || ''));
      const unit = p && p.costGbp != null ? +p.costGbp : null;
      if (unit == null) costKnown = false; else itemsCost += unit * (l.qty || 1);
    }
    itemsCost = costKnown ? fmt2(itemsCost) : null;
    const deliveryKnown = o.deliveryCost != null || st.defaultDeliveryCostGbp != null;
    const deliveryCost = o.deliveryCost != null ? o.deliveryCost : st.defaultDeliveryCostGbp;
    /* Stripe fee from balance_transaction (cached in orders.json) */
    let fee = o.feeCents != null ? o.feeCents / 100 : null;
    if ((fee == null || o.shippingCharged == null) && !MOCK_STRIPE && /^cs_/.test(String(o.id))) {
      try {
        if (o.shippingCharged == null || !o.paymentIntent) {
          const s = await stripe.checkout.sessions.retrieve(o.id);
          if (o.shippingCharged == null && s.shipping_cost && s.shipping_cost.amount_total != null) { o.shippingCharged = s.shipping_cost.amount_total; dirty = true; }
          if (!o.paymentIntent) { o.paymentIntent = s.payment_intent || ''; dirty = true; }
        }
        if (fee == null && o.paymentIntent) {
          const chl = await stripe.charges.list({ payment_intent: o.paymentIntent, limit: 1 });
          const ch = chl.data && chl.data[0];
          if (ch && ch.balance_transaction) {
            const bt = await stripe.balanceTransactions.retrieve(ch.balance_transaction);
            fee = bt.fee / 100; o.feeCents = bt.fee; dirty = true;
          }
          if (ch && (ch.refunded || ch.amount_refunded > 0)) { o.refundedCents = ch.amount_refunded; dirty = true; }
        }
      } catch (_) {}
    }
    const delCharged = o.shippingCharged != null ? o.shippingCharged / 100 : null;
    const refunded = o.refundedCents != null ? o.refundedCents / 100 : 0;
    const netProfit = (revenue != null && fee != null) ? fmt2(revenue - (delCharged || 0) - fee - (deliveryCost || 0) - (itemsCost || 0) - refunded) : null;
    const missing = [];
    if (!costKnown) missing.push('cost');
    if (!deliveryKnown) missing.push('delivery');
    if (fee == null) missing.push('fee');
    const profit = (revenue != null && itemsCost != null && deliveryKnown) ? fmt2(revenue - itemsCost - (deliveryCost || 0) - (fee || 0)) : null;
    rows.push({ id: o.id, orderNo: o.receiptNumber ? '#' + o.receiptNumber : ('DP-' + String(o.id).slice(-8).toUpperCase()), date: new Date(ts).toISOString().slice(0, 10), email: o.email, name: o.name, deliveryCharged: delCharged, goodsRevenue: revenue != null ? fmt2(revenue - (delCharged || 0)) : null, revenue, itemsCost, deliveryCost: deliveryKnown ? deliveryCost : null, fee, profit, netProfit: revenue != null && fee != null ? netProfit : null, refunded, missing });
  }
  if (dirty) { try { require('fs').writeFileSync(path.join(__dirname, 'data', 'orders.json'), JSON.stringify(oarr, null, 1)); } catch (_) {} }
  const sum = k => fmt2(rows.reduce((a, r) => a + (r[k] || 0), 0));
  const exact = rows.filter(r => !r.missing.includes('cost') && !r.missing.includes('delivery'));
  const delChargedSum = fmt2(rows.reduce((a, r) => a + (r.deliveryCharged || 0), 0));
  const delCostSum = fmt2(exact.reduce((a, r) => a + (r.deliveryCost || 0), 0));
  const netNoCogs = fmt2(rows.reduce((a, r) => a + ((r.goodsRevenue != null ? r.goodsRevenue : (r.revenue || 0)) - (r.fee || 0) - (r.deliveryCost || 0)), 0));
  const totals = { orders: rows.length, flagged: rows.length - exact.length, revenue: sum('revenue'), goodsRevenue: fmt2(rows.reduce((a, r) => a + (r.goodsRevenue || 0), 0)), deliveryCharged: delChargedSum, deliveryCost: delCostSum, deliveryNet: fmt2(delChargedSum - delCostSum), itemsCost: sum('itemsCost'), fees: sum('fee'), profit: fmt2(rows.reduce((a, r) => a + (r.netProfit || 0), 0)), exactOrders: exact.length, netNoCogs, refunds: fmt2(rows.reduce((a, r) => a + (r.refunded || 0), 0)) };
  rows.sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
  res.json({ totals, orders: rows, settings: { defaultDeliveryCostGbp: st.defaultDeliveryCostGbp, fxRate: st.fxRate } });
});

app.post('/admin/api/set-delivery', express.json(), (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  const { orderId, cost } = req.body || {};
  try {
    const file = path.join(__dirname, 'data', 'orders.json');
    const arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    const o = arr.find(x => x.id === orderId);
    if (!o) return res.status(404).json({ error: 'Заказ не найден' });
    o.deliveryCost = (cost == null || cost === '') ? null : fmt2(+cost);
    require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Не удалось сохранить' }); }
});

app.post('/admin/api/business-settings', express.json(), (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  const s = loadSettings(); const d = req.body || {};
  if (d.defaultDeliveryCostGbp !== undefined) s.defaultDeliveryCostGbp = (d.defaultDeliveryCostGbp === '' || d.defaultDeliveryCostGbp == null) ? null : fmt2(+d.defaultDeliveryCostGbp);
  if (d.fxRate !== undefined && d.fxRate !== '') s.fxRate = +d.fxRate;
  saveSettingsF(s);
  res.json({ ok: true, settings: s });
});

app.post('/admin/api/set-cost', express.json(), (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  const d = req.body || {};
  try {
    const file = path.join(__dirname, 'products.json');
    const data = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    if (d.fxRate != null && d.fxRate !== '') {
      /* bulk fill: purchase base (EUR) x FX rate, for products still without a cost */
      const fx = +d.fxRate; let n = 0;
      for (const p of data.products) {
        if ((d.overwrite || p.costGbp == null) && Number.isFinite(+p.basePriceEur)) { p.costGbp = fmt2(+p.basePriceEur * fx); CATALOG[p.id].costGbp = p.costGbp; n++; }
      }
      require('fs').writeFileSync(file, JSON.stringify(data, null, 1));
      return res.json({ ok: true, updated: n });
    }
    const p = data.products.find(x => x.id === +d.id);
    if (!p) return res.status(404).json({ error: 'Товар не найден' });
    p.costGbp = (d.cost === '' || d.cost == null) ? null : fmt2(+d.cost);
    CATALOG[p.id].costGbp = p.costGbp;
    require('fs').writeFileSync(file, JSON.stringify(data, null, 1));
    res.json({ ok: true, costGbp: p.costGbp });
  } catch (e) { res.status(500).json({ error: 'Не удалось сохранить' }); }
});

app.get('/admin/api/event-stats', (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  const d = readEvents();
  const totals = { add_to_cart: 0, wishlist_add: 0 };
  const pids = new Set();
  for (const day of Object.keys(d)) {
    for (const t of ['add_to_cart', 'wishlist_add']) totals[t] += d[day][t] || 0;
    for (const k of Object.keys(d[day])) if (k.indexOf('pid_') === 0) pids.add(k.slice(4));
  }
  const names = {};
  for (const pid of pids) { const p = CATALOG[pid]; names[pid] = p ? p.name : null; }
  res.json({ totals, byDay: d, names });
});

app.get('/admin/api/costs', (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  res.json(Object.values(CATALOG).map(p => ({ id: p.id, name: p.name, basePriceEur: p.basePriceEur, costGbp: p.costGbp != null ? p.costGbp : null })).sort((a, b) => String(a.name).localeCompare(String(b.name))));
});

/* ---- Buyer emails via Gmail SMTP (nodemailer). Requires GMAIL_USER + GMAIL_APP_PASSWORD in .env.
 * Sent once per order per type: the *_email_sent_at timestamp is written only after a SUCCESSFUL send. ---- */
let _mailer = null;
function getMailer() {
  if (_mailer !== null) return _mailer;
  const u = process.env.GMAIL_USER;
  const cid = process.env.GMAIL_CLIENT_ID, csec = process.env.GMAIL_CLIENT_SECRET, rtok = process.env.GMAIL_REFRESH_TOKEN, appPass = process.env.GMAIL_APP_PASSWORD;
  if (!u || !(appPass || (cid && csec && rtok))) { _mailer = false; return null; }
  try {
    const nodemailer = require('nodemailer');
    /* Preferred: Gmail OAuth2 (no 2-Step Verification needed). Fallback: App Password. */
    const auth = (cid && csec && rtok)
      ? { type: 'OAuth2', user: u, clientId: cid, clientSecret: csec, refreshToken: rtok }
      : { user: u, pass: appPass };
    _mailer = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth });
    return _mailer;
  } catch (e) { console.error('Mailer init error:', e.message); _mailer = false; return null; }
}
function markOrderField(orderId, field) {
  try {
    const file = path.join(__dirname, 'data', 'orders.json');
    const arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    const o = arr.find(x => x.id === orderId);
    if (o && !o[field]) { o[field] = Date.now(); require('fs').writeFileSync(file, JSON.stringify(arr, null, 1)); }
  } catch (e) { console.error('markOrderField error:', field, e.message); }
}
function sendBuyerEmail(orderId, to, subject, text, sentField) {
  const t = getMailer();
  if (!t) { console.warn('Buyer email SKIPPED (no mailer credentials in .env — need GMAIL_USER + GMAIL_CLIENT_ID/GMAIL_CLIENT_SECRET/GMAIL_REFRESH_TOKEN):', orderId, sentField); return; }
  if (!to) { console.warn('Buyer email SKIPPED (no customer email):', orderId); return; }
  t.sendMail({ from: '"Deliplus UK" <' + process.env.GMAIL_USER + '>', to, subject, text })
    .then(() => { console.log('Buyer email sent:', orderId, sentField, '->', to); markOrderField(orderId, sentField); })
    .catch(e => console.error('Buyer email FAILED:', orderId, sentField, e.message));
}
function orderRef(o) { return o.orderNo || (o.receiptNumber ? '#' + o.receiptNumber : ('DP-' + String(o.id).slice(-8).toUpperCase())); }
function trackingUrl(carrier, num) {
  return carrier === 'royal-mail'
    ? 'https://www.royalmail.com/track-your-item#/tracking-results/' + encodeURIComponent(num)
    : 'https://www.correos.es/es/en/herramientas/localizador-envios/detalle?tracking-number=' + encodeURIComponent(num);
}
function buildCancelEmail(o, refund) {
  const name = o.name || 'customer';
  const amt = refund ? '£' + (refund.amount / 100).toFixed(2) : '';
  let body = 'Dear ' + name + ',\n\nYour order ' + orderRef(o) + ' from Deliplus UK has been cancelled.\n\n';
  body += refund
    ? 'We have refunded ' + amt + ' to your original payment method.\nRefund reference: ' + refund.id + '\n\nThe money may take 5-10 business days to appear on your account, depending on your bank. Stripe will also email you a receipt for this refund.\n\n'
    : 'No payment was taken for this order, so there is no refund to process.\n\n';
  body += 'If you did not ask for this cancellation or you have any questions, just reply to this email or message us on WhatsApp: +34 672 45 03 69.\n\nKind regards,\nDeliplus UK\nhttps://deliplus.uk\n';
  return { subject: 'Your Deliplus UK order ' + orderRef(o) + ' has been cancelled' + (refund ? ' — refund of ' + amt : ''), text: body };
}
function buildShipEmail(o) {
  const name = o.name || 'customer';
  const carrierName = o.carrier === 'royal-mail' ? 'Royal Mail' : 'Correos';
  const date = o.shipped_at ? new Date(o.shipped_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'today';
  let body = 'Dear ' + name + ',\n\nGood news — your order ' + orderRef(o) + ' from Deliplus UK has been shipped.\n\nShipped on: ' + date + '\nDelivery service: ' + carrierName + '\n';
  if (o.tracking) body += 'Tracking number: ' + o.tracking + '\nTrack your parcel: ' + trackingUrl(o.carrier, o.tracking) + '\n';
  else body += 'This shipment has no tracking number, so we cannot provide a tracking link.\n';
  body += '\nPlease allow a few working days for delivery.\n\nIf you have any questions, just reply to this email or message us on WhatsApp: +34 672 45 03 69.\n\nKind regards,\nDeliplus UK\nhttps://deliplus.uk\n';
  return { subject: 'Your Deliplus UK order ' + orderRef(o) + ' has been shipped', text: body };
}

/* Owner notification helper (same FormSubmit ajax relay as the order webhook) */
function notifyOwner(subject, text) {
  if (MOCK_STRIPE) return;
  const payload = JSON.stringify({ name: 'deliplus.uk admin', _subject: subject, _template: 'box', message: text });
  const rq = require('https').request({
    hostname: 'formsubmit.co', path: '/ajax/deliplus.uk@gmail.com', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
  }, res => res.resume());
  rq.on('error', () => {});
  rq.end(payload);
}

/* Cancel + full refund in Stripe. Refund runs SERVER-SIDE with an idempotency key
 * ([orderId]_refund) so a double click / retry / network hiccup cannot refund twice. */
app.post('/admin/api/set-status', express.json(), async (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  const { orderId, shipped, tracking, action } = req.body || {};
  const track = String(tracking || '').trim().slice(0, 40).replace(/[<>]/g, '');
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(String(orderId))) return res.status(400).json({ error: 'Bad request' });
  const file = path.join(__dirname, 'data', 'orders.json');
  try {
    let arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    const o = arr.find(x => x.id === orderId);
    if (!o) return res.status(404).json({ error: 'Заказ не найден' });

    /* ---------- legacy path: prepare <-> shipped ---------- */
    if (action !== 'cancel') {
      if (typeof shipped !== 'boolean') return res.status(400).json({ error: 'Bad request' });
      if (o.status === 'cancelled') return res.status(409).json({ error: 'Заказ отменён — статус изменить нельзя' });
      const carrier = (req.body && req.body.carrier === 'royal-mail') ? 'royal-mail' : 'correos';
      let shippedAtMs = null;
      if (req.body && req.body.shippedAt) {
        const d = new Date(req.body.shippedAt);
        if (!isNaN(d.getTime())) shippedAtMs = d.getTime();
      }
      const firstShip = shipped && !o.shipped;
      o.shipped = shipped;
      o.tracking = track;
      if (shipped) {
        o.carrier = carrier;                 /* 'correos' | 'royal-mail' */
        if (shippedAtMs) o.shipped_at = shippedAtMs;          /* owner-edited date wins */
        else if (!o.shipped_at) o.shipped_at = Date.now();    /* first transition: auto now */
      }
      require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
      if (firstShip && !o.shipped_email_sent_at) {
        const em = buildShipEmail(o);
        sendBuyerEmail(orderId, o.email, em.subject, em.text, 'shipped_email_sent_at');
      }
      return res.json({ ok: true, orderId, shipped });
    }

    /* ---------- cancel + refund ---------- */
    if (o.status === 'cancelled') return res.json({ ok: true, noop: true, message: 'Заказ уже отменён — повторное действие не требуется' });
    if (o.refund_id) return res.json({ ok: true, noop: true, message: 'Возврат уже запущен', refund_id: o.refund_id, refund_status: o.refund_status });

    /* unpaid / payment not succeeded -> cancel WITHOUT refund */
    let paymentIntent = o.paymentIntent || null;
    let amountTotal = o.amount;
    if (!MOCK_STRIPE) {
      const sess = await stripe.checkout.sessions.retrieve(orderId);
      paymentIntent = sess.payment_intent || paymentIntent;
      amountTotal = sess.amount_total;
      if (sess.payment_status !== 'paid') {
        o.status = 'cancelled';
        o.cancelledAt = Date.now();
        o.cancelledBy = 'admin';
        o.refundSkipped = 'payment_not_completed';
        require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
        console.log('Order cancelled WITHOUT refund (payment not completed):', orderId);
        if (!o.cancel_email_sent_at) {
          const em = buildCancelEmail(o, null);
          sendBuyerEmail(orderId, o.email, em.subject, em.text, 'cancel_email_sent_at');
        }
        return res.json({ ok: true, noRefund: true, message: 'Возврат не нужен: платёж не завершён. Заказ переведён в «Отменён».' });
      }
    }

    /* full refund incl. delivery, GBP, idempotent */
    let refund;
    if (MOCK_STRIPE) {
      refund = { id: 're_mock_' + orderId.slice(-8), status: 'succeeded', amount: amountTotal };
      console.warn('MOCK refund for', orderId);
    } else {
      refund = await stripe.refunds.create({
        payment_intent: paymentIntent,
        amount: amountTotal,               /* full paid amount incl. shipping; currency inherited from PI */
        reason: 'requested_by_customer',
        metadata: { order_id: o.orderNo || orderId }
      }, { idempotencyKey: orderId + '_refund' });
    }

    o.status = 'cancelled';
    o.cancelledAt = Date.now();
    o.cancelledBy = 'admin';
    o.refund_id = refund.id;
    o.refund_status = refund.status;       /* pending | succeeded | failed */
    o.refund_amount = refund.amount;
    o.refund_currency = 'gbp';
    if (refund.status === 'succeeded') o.refundedAt = Date.now();
    delete o.cancel_error; delete o.cancel_error_at;
    require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
    console.log('Order CANCELLED + refund launched:', orderId, '| refund:', refund.id, refund.status, refund.amount, 'pence');

    notifyOwner('Refund initiated — order ' + (o.orderNo || orderId),
      'Order: ' + (o.orderNo || orderId) + '\nRefund: £' + (refund.amount / 100).toFixed(2) + ' GBP\nRefund status: ' + refund.status + '\nRefund ID: ' + refund.id + '\nCustomer: ' + (o.email || '') + '\n\nStripe also emails the refund receipt to the customer automatically. Allow 5–10 business days for the bank to credit it.');

    if (!o.cancel_email_sent_at) {
      const em = buildCancelEmail(o, refund);
      sendBuyerEmail(orderId, o.email, em.subject, em.text, 'cancel_email_sent_at');
    }
    return res.json({ ok: true, cancelled: true, refund_id: refund.id, refund_status: refund.status, refund_amount: refund.amount });
  } catch (e) {
    /* Stripe error: status must NOT change; surface the error to the admin card + order log */
    console.error('Cancel/refund error:', orderId, e.message);
    try {
      const arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
      const o = arr.find(x => x.id === orderId);
      if (o && o.status !== 'cancelled') {
        o.cancel_error = String(e.message).slice(0, 300);
        o.cancel_error_at = Date.now();
        require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
      }
    } catch (_) {}
    return res.status(502).json({ error: 'Stripe: ' + e.message });
  }
});

app.post('/admin/api/clear-cancel-error', express.json(), (req, res) => {
  if (!adminAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  const { orderId } = req.body || {};
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(String(orderId))) return res.status(400).json({ error: 'Bad request' });
  try {
    const file = path.join(__dirname, 'data', 'orders.json');
    const arr = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    const o = arr.find(x => x.id === orderId);
    if (!o) return res.status(404).json({ error: 'Заказ не найден' });
    delete o.cancel_error; delete o.cancel_error_at;
    require('fs').writeFileSync(file, JSON.stringify(arr, null, 1));
    return res.json({ ok: true });
  } catch (e) { return res.status(500).json({ error: 'Server error' }); }
});

/* ---- Lightweight event counter (no PII) ----
 * Counts add_to_cart / wishlist_add per day. Stored in data/events.json.
 */
const EVENT_TYPES = new Set(['add_to_cart', 'wishlist_add']);
const fsEv = require('fs');
const EVENTS_FILE = path.join(__dirname, 'data', 'events.json');
function readEvents() {
  try { return JSON.parse(fsEv.readFileSync(EVENTS_FILE, 'utf8')); } catch (e) { return {}; }
}
function writeEvents(d) {
  try { fsEv.writeFileSync(EVENTS_FILE, JSON.stringify(d)); } catch (e) {}
}
app.post('/api/event', express.json(), (req, res) => {
  const { type, pid } = req.body || {};
  if (!EVENT_TYPES.has(type)) return res.status(400).json({ ok: false });
  const day = new Date().toISOString().slice(0, 10);
  const d = readEvents();
  if (!d[day]) d[day] = {};
  d[day][type] = (d[day][type] || 0) + 1;
  const key = 'pid_' + String(parseInt(pid, 10) || 0);
  d[day][key] = (d[day][key] || 0) + 1;
  /* keep only last 90 days */
  const days = Object.keys(d).sort();
  while (days.length > 90) delete d[days.shift()];
  writeEvents(d);
  res.json({ ok: true });
});
app.get('/api/event-stats', (req, res) => {
  const d = readEvents();
  const totals = { add_to_cart: 0, wishlist_add: 0 };
  for (const day of Object.keys(d)) {
    for (const t of ['add_to_cart', 'wishlist_add']) totals[t] += d[day][t] || 0;
  }
  res.json({ totals, byDay: d });
});
/* ---- end event counter ---- */
/* ---- Shipping quote (display only): what the cart UI shows before checkout ---- */
app.post('/api/shipping-quote', express.json(), (req, res) => {
  const { country, subtotalPence } = req.body || {};
  const sub = Math.max(0, parseInt(subtotalPence, 10) || 0);
  const q = computeShipping(country, sub);
  res.json(q);
});

app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));
app.listen(PORT, () => {
  console.log(`Deliplus UK store server running on port ${PORT}${MOCK_STRIPE ? ' (MOCK STRIPE MODE)' : ''}`);
});
