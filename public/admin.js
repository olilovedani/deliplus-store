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
  const f = (el('f') && el('f').value) || 'all';
  const rows = ORDERS.filter(function (o) {
    const st = o.status === 'cancelled' ? 'cancelled' : (o.shipped ? 'shipped' : 'preparing');
    if (f !== 'all' && f !== st) return false;
    return !q || (o.id + ' ' + o.email + ' ' + o.name + ' ' + o.city + ' ' + (o.address || '')).toLowerCase().includes(q);
  });
  if (!el('f')) {
    const sel = document.createElement('select');
    sel.id = 'f'; sel.style.maxWidth = '16rem'; sel.style.marginBottom = '.6rem';
    sel.innerHTML = '<option value="all">Все статусы</option><option value="preparing">Подтверждён</option><option value="shipped">Отправлен</option><option value="cancelled">Отменён</option>';
    sel.onchange = render;
    el('q').parentNode.insertBefore(sel, el('q').nextSibling);
  }
  el('orders').innerHTML = rows.map(function (o) {
    const oid = String(o.id);
    return '<div class="card"><div class="row" style="justify-content:space-between">'
      + '<div><strong>' + esc(o.orderNo || oid) + '</strong><br><span class="muted">'
      + new Date(o.ts).toLocaleDateString('ru-RU') + ' · ' + esc(o.name || '') + (o.city ? ' · ' + esc(o.city) : '') + ' · ' + esc(o.email) + '</span></div>'
      + '<div style="text-align:right"><strong>' + (o.amount ? (o.amount / 100).toFixed(2) + ' ' + String(o.currency || 'gbp').toUpperCase() : '') + '</strong><br>'
      + (o.status === 'cancelled' ? '<span class="pill c">Отменён</span>' : (o.shipped ? '<span class="pill s">Отправлен</span>' : '<span class="pill">Подтверждён</span>')) + '</div></div>'
      + ((o.lines && o.lines.length) ? '<div style="margin:.5rem 0">' + o.lines.map(function (l) {
          const im = l.image || '/img/jalea-real-nad-collagen-set.webp';
          return '<div style="display:flex;align-items:center;gap:.5rem;padding:.25rem 0;font-size:.82rem">'
            + '<img src="' + esc(im) + '" onerror="this.onerror=null;this.src=\'/img/jalea-real-nad-collagen-set.webp\'" style="width:2.6rem;height:2.6rem;object-fit:contain;border:1px solid #eef2f7;border-radius:.4rem" alt="">'
            + '<span style="flex:1">' + esc(l.name) + ' × ' + l.qty + '</span><b>£' + (l.price != null ? l.price.toFixed(2) : '') + '</b></div>'
            + (l.parts ? '<div style="padding-left:3.2rem;font-size:.72rem;color:#64748b">Состав сета: ' + l.parts.map(function (pp) { return esc(pp.name) + ' — £' + pp.price.toFixed(2); }).join(' · ') + '</div>' : '');
        }).join('') + '</div>' : '')
      + addrBlockHtml(o)
      + (o.status === 'cancelled' ? '<div class="pill c" style="display:inline-block;margin:.4rem 0">Отменён — возврат £' + (o.refund_amount != null ? (o.refund_amount / 100).toFixed(2) : ((o.amount || 0) / 100).toFixed(2)) + ', статус возврата: ' + esc(o.refund_status || 'pending') + (o.refund_id ? ', refund_id: ' + esc(o.refund_id) : '') + (o.refundSkipped ? ' (без возврата: ' + esc(o.refundSkipped) + ')' : '') + '</div>' : '')
      + (function () { const le = localErrGet(o.id); const msg = o.cancel_error || (le && le.message); if (!msg) return ''; const ts = o.cancel_error_at || (le && le.ts); return '<div class="cerr"><strong>Ошибка отмены</strong> (' + esc(new Date(ts || Date.now()).toLocaleString('ru-RU')) + '): ' + esc(msg) + ' <button style="background:#fff;border:1px solid #fca5a5;color:#991b1b;padding:.15rem .5rem;font-size:.7rem;border-radius:.4rem;cursor:pointer" onclick="clearCancelError(\'' + o.id + '\')">Закрыть</button></div>'; })()
      + (o.shipped && o.status !== 'cancelled' ? '<div style="font-size:.8rem;margin:.3rem 0">Отправлен: ' + (o.shipped_at ? new Date(o.shipped_at).toLocaleDateString('ru-RU', { timeZone: 'Europe/Madrid' }) : '—') + ' · ' + (o.carrier === 'royal-mail' ? 'Royal Mail' : 'Correos') + (o.tracking ? ' · трек: ' + esc(o.tracking) : ' · без трек-номера') + '</div>' : '')
      + (o.lastError ? '<div class="err">Ошибка Stripe: ' + esc(o.lastError.message) + '</div>' : '')
      + '<div class="row"><select id="st-' + oid + '" onchange="stChange(\'' + oid + '\')">'
      + '<option value="preparing"' + (o.status !== 'cancelled' && !o.shipped ? ' selected' : '') + '>Подтверждён — готовится к отправке</option>'
      + '<option value="shipped"' + (o.status !== 'cancelled' && o.shipped ? ' selected' : '') + '>Отправлен</option>'
      + '<option value="cancelled"' + (o.status === 'cancelled' ? ' selected' : '') + '>Отменён</option>'
      + '</select>'
      + '<div id="ship-' + oid + '" style="' + (o.shipped && o.status !== 'cancelled' ? 'display:flex;gap:.4rem;flex-wrap:wrap;align-items:center' : 'display:none') + '">'
      + '<select id="car-' + oid + '" onchange="carChange(\'' + oid + '\')">'
      + '<option value="correos"' + (o.carrier !== 'royal-mail' ? ' selected' : '') + '>Correos</option>'
      + '<option value="royal-mail"' + (o.carrier === 'royal-mail' ? ' selected' : '') + '>Royal Mail</option></select>'
      + '<input type="date" id="sd-' + oid + '" value="' + (o.shipped_at ? new Date(o.shipped_at).toISOString().slice(0, 10) : '') + '" style="margin-bottom:0">'
      + '<input id="tr-' + oid + '" placeholder="' + ((o.carrier === 'royal-mail') ? 'Трек-номер (Royal Mail)' : 'Трек-номер (Correos)') + '" value="' + esc(o.tracking || '') + '" style="margin-bottom:0;max-width:12rem">'
      + '</div>'
      + '<button onclick="save(\'' + oid + '\')">Сохранить</button> <button onclick="saveNoTrack(\'' + oid + '\')">Отправлено без трек-номера</button> <span id="msg-' + oid + '"></span></div></div>';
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
  const val = el('st-' + id).value;
  if (val === 'cancelled') { confirmCancel(id); return; }
  const shipRow = el('ship-' + id);
  if (shipRow) shipRow.style.display = val === 'shipped' ? 'flex' : 'none';
  if (val === 'shipped') {
    const sd = el('sd-' + id);
    if (sd && !sd.value) { const n = new Date(); sd.value = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); }
  }
}
function carChange(id) {
  const c = el('car-' + id).value;
  el('tr-' + id).placeholder = c === 'royal-mail' ? 'Трек-номер (Royal Mail)' : 'Трек-номер (Correos)';
}

/* ---- Cancel + Stripe refund flow ---- */
/* Client-side fallback: any failed cancel leaves a persistent error box even if the server could not record it (network drop, unexpected response) */
function localErrPut(id, msg) {
    try {
        const m = JSON.parse(sessionStorage.getItem('dp-cancel-errors') || '{}');
        m[id] = { message: String(msg).slice(0, 300), ts: Date.now() };
        sessionStorage.setItem('dp-cancel-errors', JSON.stringify(m));
    } catch (e) {}
}
function localErrGet(id) {
    try { return JSON.parse(sessionStorage.getItem('dp-cancel-errors') || '{}')[id] || null; } catch (e) { return null; }
}
function localErrClear(id) {
    try {
        const m = JSON.parse(sessionStorage.getItem('dp-cancel-errors') || '{}');
        delete m[id];
        sessionStorage.setItem('dp-cancel-errors', JSON.stringify(m));
    } catch (e) {}
}
let cancelPendingId = null;
function openCancelModal(id) {
  const o = ORDERS.find(function (x) { return String(x.id) === id; });
  const num = o ? (o.orderNo || id) : id;
  const amt = o && o.amount ? '£' + (o.amount / 100).toFixed(2) : '';
  cancelPendingId = id;
  el('cm-text').textContent = 'Отменить заказ № ' + num + ' и вернуть ' + amt + ' покупателю в Stripe?';
  const w = el('cm-warn');
  if (o && o.shipped) { w.textContent = 'Внимание: заказ уже отмечен как отправленный.'; w.style.display = 'block'; }
  else { w.textContent = ''; w.style.display = 'none'; }
  el('cancel-modal').style.display = 'flex';
}
function confirmCancel(id) { openCancelModal(id); }
function confirmCancelYes() {
  el('cancel-modal').style.display = 'none';
  const id = cancelPendingId; cancelPendingId = null;
  if (id) doCancelRefund(id);
}
function confirmCancelNo() {
  el('cancel-modal').style.display = 'none';
  const id = cancelPendingId; cancelPendingId = null;
  if (!id) return;
  const o = ORDERS.find(function (x) { return String(x.id) === id; });
  const st = el('st-' + id);
  if (st) st.value = o && o.shipped ? 'shipped' : 'preparing';
  const tr = el('tr-' + id);
  if (tr) tr.style.display = o && o.shipped ? '' : 'none';
}
async function doCancelRefund(id) {
  el('msg-' + id).innerHTML = '<span class="muted">Запуск возврата…</span>';
  try {
    const r = await fetch('/admin/api/set-status', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: id, action: 'cancel' })
    });
    const d = await r.json().catch(function () { return {}; });
    if (r.ok && d.ok) {
      localErrClear(id);
      el('msg-' + id).innerHTML = '<span class="ok">' + esc(d.message || 'Отменено') + '</span>';
    } else {
      localErrPut(id, d.error || 'HTTP ' + r.status + ' — неуспешный ответ сервера');
      el('msg-' + id).innerHTML = '<span class="err">' + esc(d.error || ('HTTP ' + r.status)) + '</span>';
    }
    load(); /* re-render: server-persisted cancel_error and/or local fallback box */
  } catch (e) {
    localErrPut(id, 'Сетевой сбой при отмене: ' + String(e).slice(0, 200));
    el('msg-' + id).innerHTML = '<span class="err">Сеть: ' + esc(String(e).slice(0, 80)) + '</span>';
    load();
  }
}

async function clearCancelError(id) {
  localErrClear(id);
  try { await fetch('/admin/api/clear-cancel-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: id }) }); } catch (e) {}
  load();
}

async function saveNoTrack(id) { save(id, true); }
async function save(id, noTrack) {
  if (el('st-' + id).value === 'cancelled') { confirmCancel(id); return; }
  if (el('st-' + id).value === 'cancelled') { localErrClear(id); }
  const shipped = el('st-' + id).value === 'shipped';
  const trackEl = el('tr-' + id);
  let tracking = trackEl ? trackEl.value.trim() : '';
  if (noTrack) tracking = '';
  const carrier = el('car-' + id) ? el('car-' + id).value : 'correos';
  const sdEl = el('sd-' + id);
  const shippedAt = sdEl && sdEl.value ? sdEl.value : '';
  const r = await fetch('/admin/api/set-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId: id, shipped: shipped, tracking: tracking, carrier: carrier, shippedAt: shippedAt })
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

/* ---- Stats tab ---- */
let STATS = null;
let PRODUCT_NAMES = {};
async function loadStats() {
  const r = await fetch('/admin/api/event-stats');
  if (r.status === 401) { location.reload(); return; }
  STATS = await r.json();
  PRODUCT_NAMES = STATS.names || {};
  const t = STATS.totals;
  el('stat-cards').innerHTML = bizCard('Добавлений в корзину (всего)', t.add_to_cart) + bizCard('Добавлений в вишлист (всего)', t.wishlist_add);
  const days = Object.keys(STATS.byDay).sort().reverse();
  if (!days.length) { el('stat-table').innerHTML = '<tbody><tr><td class="muted">Событий пока нет</td></tr></tbody>'; return; }
  const rows = days.map(function (day) {
    const d = STATS.byDay[day];
    const items = Object.keys(d).filter(function (k) { return k.indexOf('pid_') === 0; }).map(function (k) {
      const pid = k.slice(4);
      const nm = PRODUCT_NAMES[pid];
      return '#' + pid + (nm ? ' — ' + esc(String(nm)).slice(0, 40) : '') + ': ' + d[k];
    }).join('<br>');
    return '<tr><td>' + day + ' <span class="muted">(UTC)</span></td>'
      + '<td>' + (d.add_to_cart || 0) + '</td>'
      + '<td>' + (d.wishlist_add || 0) + '</td>'
      + '<td>' + (items || '<span class="muted">—</span>') + '</td></tr>';
  }).join('');
  el('stat-table').innerHTML = '<thead><tr><th>Дата</th><th>В корзину</th><th>В вишлист</th><th>Товары (ID — название: кликов)</th></tr></thead><tbody>' + rows + '</tbody>';
}

/* ---- Business tab ---- */
let BIZ = null;
let COSTS = [];
function showTab(t) {
  const orders = t === 'orders', stats = t === 'stats';
  el('view-orders').style.display = orders ? '' : 'none';
  el('view-business').style.display = (!orders && !stats) ? '' : 'none';
  el('view-stats').style.display = stats ? '' : 'none';
  const active = function (btn, on) { el(btn).style.background = on ? '' : '#e2e8f0'; el(btn).style.color = on ? '' : '#1f2937'; };
  active('tab-orders', orders); active('tab-business', !orders && !stats); active('tab-stats', stats);
  if (stats && !STATS) loadStats();
}
function gbp(n) { return n == null ? '—' : '£' + n.toFixed(2); }
function bizCard(label, val) {
  return '<div class="card" style="min-width:8rem"><div class="muted">' + label + '</div><strong style="font-size:1.05rem">' + val + '</strong></div>';
}
async function loadBiz() {
  const r = await fetch('/admin/api/business?from=' + encodeURIComponent(el('biz-from').value) + '&to=' + encodeURIComponent(el('biz-to').value));
  if (r.status === 401) { location.reload(); return; }
  BIZ = await r.json();
  if (el('set-delivery').value === '') el('set-delivery').value = BIZ.settings.defaultDeliveryCostGbp != null ? BIZ.settings.defaultDeliveryCostGbp : '';
  if (el('set-fx').value === '') el('set-fx').value = BIZ.settings.fxRate != null ? BIZ.settings.fxRate : '';
  const t = BIZ.totals;
  el('biz-cards').innerHTML = bizCard('Заказов', t.orders) + bizCard('Выручка (всего)', gbp(t.revenue)) + bizCard('— из неё доставка (клиент)', gbp(t.deliveryCharged)) + bizCard('Выручка (товары)', gbp(t.goodsRevenue)) + bizCard('Закупка', gbp(t.itemsCost)) + bizCard('Доставка (наша, перевозчику)', gbp(t.deliveryCost)) + bizCard('Маржа доставки', gbp(t.deliveryNet)) + bizCard('Комиссия Stripe', gbp(t.fees))
    + '<div class="card" style="min-width:12rem;border:2px solid #047857"><div class="muted">ЧИСТАЯ ПРИБЫЛЬ</div><strong style="color:#047857;font-size:1.35rem">' + gbp(t.profit) + '</strong><div class="muted">товары − комиссия − закупка − наша доставка (доставка клиента не в прибыли)' + (t.flagged ? '<br>⚠ ' + t.flagged + ' заказов без стоимости доставки перевозчику — реальная прибыль ниже на их перевозку' : '') + '</div></div>'
    + '<div class="card" style="min-width:12rem"><div class="muted">Чистая прибыль (без закупки)</div><strong style="font-size:1.1rem">' + gbp(t.netNoCogs) + '</strong><div class="muted">оценка: выручка за товары − комиссия − наша доставка, ещё без себестоимости товаров</div></div>';
  const rows = BIZ.orders.map(function (o) {
    const flags = o.missing.map(function (m) { return m === 'cost' ? '⚠ нет закупочной цены' : m === 'delivery' ? '⚠ нет стоимости доставки' : 'нет комиссии Stripe'; }).join(', ');
    return '<tr><td>' + o.date + '</td><td>' + esc(o.orderNo) + '<br><span class="muted">' + esc(o.name || '') + '</span></td>'
      + '<td>' + gbp(o.revenue) + '<br><span class="muted">товары ' + gbp(o.goodsRevenue) + ' · дост. ' + gbp(o.deliveryCharged) + '</span></td>'
      + '<td>' + (o.itemsCost == null ? '<span class="muted">⚠ нет данных</span>' : gbp(o.itemsCost)) + '</td>'
      + '<td><input title="Сколько вы платите перевозчику за этот заказ" id="dlv-' + o.id + '" type="number" step="0.01" min="0" value="' + (o.deliveryCost != null ? o.deliveryCost : '') + '" placeholder="—"></td>'
      + '<td>' + gbp(o.fee) + '</td>'
      + '<td>' + (o.netProfit == null ? '<span class="muted">нет комиссии Stripe</span>' : '<b style="color:' + (o.netProfit >= 0 ? '#047857' : '#dc2626') + '">' + gbp(o.netProfit) + '</b>' + (o.itemsCost == null ? '<br><span class="muted">без закупки</span>' : '')) + '</td>'
      + '<td><button onclick="saveDelivery(\'' + o.id + '\')" title="Сохранить доставку">✓</button></td></tr>';
  }).join('');
  el('biz-table').innerHTML = '<thead><tr><th>Дата</th><th>Заказ</th><th>Выручка</th><th>Закупка</th><th>Доставка £</th><th>Комиссия</th><th>Прибыль</th><th></th></tr></thead><tbody>' + rows + '</tbody>';
}
async function saveDelivery(id) {
  const v = el('dlv-' + id).value;
  const r = await fetch('/admin/api/set-delivery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: id, cost: v === '' ? null : +v }) });
  if (r.ok) loadBiz();
}
async function saveBizSettings() {
  const r = await fetch('/admin/api/business-settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ defaultDeliveryCostGbp: el('set-delivery').value, fxRate: el('set-fx').value }) });
  if (r.ok) loadBiz();
}
async function bulkCosts() {
  if (!confirm('Заполнить закупочные цены для товаров без цены: закупочная база EUR × курс?')) return;
  const r = await fetch('/admin/api/set-cost', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fxRate: el('set-fx').value || 0.87 }) });
  const d = await r.json().catch(function () { return {}; });
  if (r.ok) { alert('Обновлено товаров: ' + d.updated); loadCosts(); loadBiz(); }
}
async function loadCosts() {
  const r = await fetch('/admin/api/costs');
  if (!r.ok) return;
  COSTS = await r.json();
  renderCosts();
}
function renderCosts() {
  const q = (el('cost-q').value || '').trim().toLowerCase();
  const list = COSTS.filter(function (p) { return !q || p.name.toLowerCase().includes(q); }).slice(0, 40);
  el('costs').innerHTML = list.map(function (p) {
    return '<div class="line"><span style="flex:1">' + esc(p.name) + ' <span class="muted">(закупка EUR ' + p.basePriceEur + ')</span></span>'
      + '<input id="cost-' + p.id + '" type="number" step="0.01" min="0" value="' + (p.costGbp != null ? p.costGbp : '') + '" placeholder="£" style="max-width:6rem;margin-bottom:0">'
      + '<button onclick="saveCost(' + p.id + ')" style="padding:.3rem .7rem">✓</button></div>';
  }).join('') || '<p class="muted">Ничего не найдено.</p>';
}
async function saveCost(id) {
  const v = el('cost-' + id).value;
  const r = await fetch('/admin/api/set-cost', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id, cost: v === '' ? null : +v }) });
  if (r.ok) { const p = COSTS.find(function (x) { return x.id === id; }); if (p) p.costGbp = v === '' ? null : +v; }
}
