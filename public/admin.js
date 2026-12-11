/* Deliplus UK — admin panel client script (served from /admin.js, no template nesting) */
let ORDERS = [];
function el(id) { return document.getElementById(id); }

async function login() {
  const r = await fetch('/admin/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: el('u').value, pass: el('p').value })
  });
  const d = await r.json().catch(function () { return {}; });
  if (r.ok && d.ok) {
    el('login-view').style.display = 'none';
    el('panel-view').style.display = 'block';
    load();
  } else {
    el('login-msg').innerHTML = '<p class="err">' + (d.error || 'Ошибка входа') + '</p>';
  }
}

async function load() {
  const r = await fetch('/admin/api/orders');
  if (r.status === 401) {
    el('panel-view').style.display = 'none';
    el('login-view').style.display = 'block';
    return;
  }
  ORDERS = await r.json();
  render();
}

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function render() {
  const q = el('q').value.trim().toLowerCase();
  const rows = ORDERS.filter(function (o) {
    return !q || (o.id + ' ' + o.email + ' ' + o.name + ' ' + o.city + ' ' + (o.address || '')).toLowerCase().includes(q);
  });
  el('orders').innerHTML = rows.map(function (o) {
    const oid = String(o.id);
    return '<div class="card"><div class="row" style="justify-content:space-between">'
      + '<div><strong>' + esc(o.orderNo || oid) + '</strong><br><span class="muted">'
      + new Date(o.ts).toLocaleDateString('ru-RU') + ' · ' + esc(o.name || '') + (o.city ? ' · ' + esc(o.city) : '') + ' · ' + esc(o.email) + '</span></div>'
      + '<div style="text-align:right"><strong>' + (o.amount ? (o.amount / 100).toFixed(2) + ' ' + String(o.currency || 'gbp').toUpperCase() : '') + '</strong><br>'
      + (o.shipped ? '<span class="pill s">Отправлен</span>' : '<span class="pill">Подтверждён</span>') + '</div></div>'
      + ((o.lines && o.lines.length) ? '<div style="margin:.5rem 0">' + o.lines.map(function (l) {
          const im = l.image || '/img/jalea-real-nad-collagen-set.jpg';
          return '<div style="display:flex;align-items:center;gap:.5rem;padding:.25rem 0;font-size:.82rem">'
            + '<img src="' + esc(im) + '" onerror="this.onerror=null;this.src=\'/img/jalea-real-nad-collagen-set.jpg\'" style="width:2.6rem;height:2.6rem;object-fit:contain;border:1px solid #eef2f7;border-radius:.4rem" alt="">'
            + '<span style="flex:1">' + esc(l.name) + ' × ' + l.qty + '</span><b>£' + (l.price != null ? l.price.toFixed(2) : '') + '</b></div>';
        }).join('') + '</div>' : '')
      + addrBlockHtml(o)
      + '<div class="row"><select id="st-' + oid + '" onchange="stChange(\'' + oid + '\')">'
      + '<option value="preparing"' + (!o.shipped ? ' selected' : '') + '>Подтверждён — готовится к отправке</option>'
      + '<option value="shipped"' + (o.shipped ? ' selected' : '') + '>Отправлен</option>'
      + '</select>'
      + '<input id="tr-' + oid + '" placeholder="Трек-номер (Royal Mail, Evri…)" value="' + esc(o.tracking || '') + '" style="margin-bottom:0;max-width:12rem;' + (o.shipped ? '' : 'display:none') + '">'
      + '<button onclick="save(\'' + oid + '\')">Сохранить</button> <span id="msg-' + oid + '"></span></div></div>';
  }).join('') || '<p class="muted">Заказов пока нет.</p>';
}

function countryName(c) {
  const M = { GB: 'United Kingdom', IE: 'Ireland', ES: 'Spain', FR: 'France', DE: 'Germany', IT: 'Italy', NL: 'Netherlands', BE: 'Belgium', PT: 'Portugal', AT: 'Austria', PL: 'Poland', SE: 'Sweden', FI: 'Finland', DK: 'Denmark', GR: 'Greece', NO: 'Norway', LT: 'Lithuania', LV: 'Latvia', EE: 'Estonia', US: 'United States', CA: 'Canada', AU: 'Australia', NZ: 'New Zealand' };
  c = String(c || '').toUpperCase();
  return M[c] || c;
}

function addrLines(o) {
  const a = o.addr;
  if (a) {
    return [a.name, a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(', '), countryName(a.country)].filter(function (x) { return x && String(x).trim(); });
  }
  return String(o.address || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
}

function addrBlockHtml(o) {
  const lines = addrLines(o);
  if (!lines.length && !o.phone) {
    return '<p class="muted" style="margin:.3rem 0">Адрес не указан — проверьте сессию в Stripe Dashboard.</p>';
  }
  const head = lines.length ? lines[0] : '';
  const rest = lines.slice(1);
  return '<div style="margin:.4rem 0;padding:.55rem .7rem;background:#f8fafc;border:1px solid #e2e8f0;border-radius:.5rem;font-size:.85rem;line-height:1.45">'
    + (head ? '<strong>📦 ' + esc(head) + '</strong><br>' : '')
    + rest.map(esc).join('<br>')
    + (rest.length ? '<br>' : '')
    + '☎ ' + esc(o.phone || '—') + ' · ✉ ' + esc(o.email)
    + ' <button onclick="copyAddr(\'' + String(o.id) + '\')" style="margin-left:.4rem;font-size:.72rem;padding:.15rem .5rem">Копировать адрес</button>'
    + '<span id="cp-' + String(o.id) + '" class="ok" style="font-size:.72rem"></span></div>';
}

function addrText(o) {
  const lines = addrLines(o);
  return lines.join('\n') + '\nPhone: ' + (o.phone || '—') + '\nEmail: ' + (o.email || '—');
}

function copyAddr(id) {
  const o = ORDERS.find(function (x) { return x.id === id; });
  if (!o) return;
  const t = addrText(o);
  const done = function () { const s = el('cp-' + id); if (s) { s.textContent = 'Скопировано ✓'; setTimeout(function () { s.textContent = ''; }, 2000); } };
  const ta = document.createElement('textarea');
  ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  ta.remove();
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, done); } else { done(); }
}

function stChange(id) {
  const shipped = el('st-' + id).value === 'shipped';
  el('tr-' + id).style.display = shipped ? '' : 'none';
}

async function save(id) {
  const shipped = el('st-' + id).value === 'shipped';
  const trackEl = el('tr-' + id);
  const tracking = trackEl ? trackEl.value.trim() : '';
  const r = await fetch('/admin/api/set-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId: id, shipped: shipped, tracking: tracking })
  });
  const d = await r.json().catch(function () { return {}; });
  el('msg-' + id).innerHTML = (r.ok && d.ok) ? '<span class="ok">Сохранено</span>' : '<span class="err">Ошибка</span>';
  if (r.ok && d.ok) load();
}

async function logout() {
  await fetch('/admin/api/logout', { method: 'POST' });
  location.reload();
}

el('p').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
