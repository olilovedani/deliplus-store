/* SSR shared drawers: basket (with checkout) + wishlist. Used by all category/product pages. */
(function () {
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || d); return v; } catch (e) { return d; } }
  function cart() { var c = read('dp-cart', '[]'); return Array.isArray(c) ? c : []; }
  function wl() { var w = read('dp-wishlist', '[]'); return Array.isArray(w) ? w : []; }
  function cCount() { return cart().reduce(function (s, i) { return s + (i.qty || 1); }, 0); }
  function fmt(n) { return '£' + n.toFixed(2); }
  function badge(el, n) { if (!el) return; el.textContent = n; el.style.display = n > 0 ? 'inline-flex' : 'none'; }
  var IN = 'width:100%;font-size:.8rem;padding:.55rem .7rem;border:1px solid #e5e7eb;border-radius:.55rem;background:#fff;outline:none';
  var view = 'cart', products = null;
  function counters() { badge($('ssr-cart-count'), cCount()); badge($('ssr-wl-count'), wl().length); }
  function toast(txt) {
    var t = $('dp-toast');
    if (!t) { t = document.createElement('div'); t.id = 'dp-toast'; t.style.cssText = 'position:fixed;bottom:1.2rem;left:50%;transform:translateX(-50%);background:#065F46;color:#fff;padding:.7rem 1.2rem;border-radius:.8rem;font-size:.85rem;z-index:99;box-shadow:0 8px 20px rgba(0,0,0,.25)'; document.body.appendChild(t); }
    t.textContent = txt; t.style.display = 'block'; clearTimeout(window.__dpToastT); window.__dpToastT = setTimeout(function () { t.style.display = 'none'; }, 2600);
  }
  var wrap = null;
  function build() {
    if ($('ssr-drawer-wrap')) return;
    wrap = document.createElement('div'); wrap.id = 'ssr-drawer-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:70';
    wrap.innerHTML = '<div id="ssr-drawer" style="position:absolute;right:0;top:0;height:100dvh;width:100%;max-width:28rem;background:#fff;box-shadow:-8px 0 24px rgba(0,0,0,.2);display:flex;flex-direction:column"><div style="background:#006838;color:#fff;padding:1rem 1.2rem;display:flex;justify-content:space-between;align-items:center"><h2 id="ssr-drawer-title" style="margin:0;font-size:1.05rem">Your Basket</h2><button id="ssr-drawer-close" style="background:none;border:none;color:#fff;font-size:1.6rem;cursor:pointer;line-height:1" aria-label="Close">&times;</button></div><div id="ssr-drawer-body" style="flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:1rem 1.2rem"></div><div id="ssr-drawer-foot" style="border-top:1px solid #e5e7eb;background:#f9fafb;padding:1rem 1.2rem"></div></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    $('ssr-drawer-close').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  function close() { var w = $('ssr-drawer-wrap'); if (w) w.style.display = 'none'; }
  function open(v) { view = v || 'cart'; build(); wrap.style.display = 'block'; render(); }
  function img(it) { return '<img src="' + esc(it.image || '/img/jalea-real-nad-collagen-set.webp') + '" onerror="this.onerror=null;this.src=\'/img/jalea-real-nad-collagen-set.webp\'" style="width:2.8rem;height:2.8rem;object-fit:contain;border:1px solid #eef2f7;border-radius:.4rem;background:#fff" alt="">'; }
  function row(it, attr) {
    return '<div style="display:flex;gap:.6rem;align-items:center;padding:.5rem 0;border-bottom:1px solid #f1f5f9">'
      + img(it)
      + '<div style="flex:1;min-width:0"><div style="font-size:.8rem;line-height:1.3">' + esc(it.name) + '</div><div style="font-size:.75rem;color:#6b7280">' + fmt(it.price) + (it.qty && it.qty > 1 ? ' × ' + it.qty : '') + '</div></div>'
      + '<button data-ssr-' + attr + '="' + it.id + '" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:.72rem;text-decoration:underline">Remove</button></div>';
  }
  function renderCart() {
    $('ssr-drawer-title').textContent = '🛒 Your Basket';
    var b = $('ssr-drawer-body'), f = $('ssr-drawer-foot'), c = cart();
    if (!c.length) { b.innerHTML = '<p style="color:#6b7280;text-align:center;padding:2rem 0">Your basket is empty</p>'; f.innerHTML = ''; return; }
    var sub = c.reduce(function (s, i) { return s + i.price * (i.qty || 1); }, 0);
    var left = Math.max(0, 50 - sub);
    b.innerHTML = c.map(function (it) { return row(it, 'rm'); }).join('');
    f.innerHTML = '<div style="font-size:.75rem;color:#6b7280;margin-bottom:.5rem">' + (left > 0 ? 'Add ' + fmt(left) + ' more for free delivery' : '🎉 You’ve unlocked FREE delivery!') + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-weight:800;margin-bottom:.5rem"><span>Subtotal</span><span>' + fmt(sub) + '</span></div>'
      + '<div style="font-size:.7rem;color:#6b7280;margin-bottom:.6rem">UK rate shown — Europe £6.95 · Worldwide £10.95, final rate by delivery address at checkout. Free delivery over £50.</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:.5rem">'
      + '<input id="ssr-co-name" placeholder="First name *" style="' + IN + '"><input id="ssr-co-surname" placeholder="Surname *" style="' + IN + '">'
      + '<input id="ssr-co-email" placeholder="Email *" style="' + IN + '"><input id="ssr-co-phone" placeholder="Phone *" style="' + IN + '"></div>'
      + '<input id="ssr-co-address" placeholder="Full delivery address *" style="' + IN + ';margin-top:.5rem">'
      + '<button id="ssr-pay" style="width:100%;background:#007A48;color:#fff;border:none;border-radius:.8rem;padding:.85rem;font-weight:700;cursor:pointer;margin-top:.7rem">Pay for order</button>'
      + '<div id="ssr-pay-msg" style="font-size:.75rem;color:#ef4444;margin-top:.4rem"></div>';
    Array.prototype.forEach.call(b.querySelectorAll('[data-ssr-rm]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = +btn.getAttribute('data-ssr-rm');
        localStorage.setItem('dp-cart', JSON.stringify(cart().filter(function (i) { return i.id !== id; })));
        refresh();
      });
    });
    $('ssr-pay').addEventListener('click', pay);
  }
  function val(id) { var el = $(id); return el ? el.value.trim() : ''; }
  function pay() {
    var cust = { name: val('ssr-co-name'), surname: val('ssr-co-surname'), email: val('ssr-co-email'), phone: val('ssr-co-phone'), address: val('ssr-co-address') };
    for (var k in cust) if (!cust[k]) { $('ssr-pay-msg').textContent = 'Please complete all required contact and delivery fields.'; return; }
    var btn = $('ssr-pay'), msg = $('ssr-pay-msg');
    btn.disabled = true; btn.textContent = 'Redirecting to secure payment…'; msg.textContent = '';
    fetch('/create-checkout-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cart: cart().map(function (i) { return { id: i.id, qty: i.qty || 1 }; }), customer: cust }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.url) { window.location.href = d.url; } else { throw new Error((d && d.error) || 'Error'); } })
      .catch(function (e) { msg.textContent = String(e.message || e).slice(0, 160); btn.disabled = false; btn.textContent = 'Pay for order'; });
  }
  function renderWishlist() {
    $('ssr-drawer-title').textContent = '❤️ Your Wishlist';
    var b = $('ssr-drawer-body'), f = $('ssr-drawer-foot'), w = wl();
    if (!w.length) { b.innerHTML = '<p style="color:#6b7280;text-align:center;padding:2rem 0">Your wishlist is empty</p>'; f.innerHTML = ''; return; }
    if (!products) {
      b.innerHTML = '<p style="color:#6b7280;text-align:center;padding:2rem 0">Loading…</p>';
      fetch('/api/products').then(function (r) { return r.json(); }).then(function (list) { products = {}; list.forEach(function (p) { products[p.id] = p; }); render(); }).catch(function () { b.innerHTML = '<p style="color:#ef4444">Could not load wishlist.</p>'; });
      return;
    }
    var html = '';
    w.forEach(function (id) {
      var p = products[id]; if (!p) return;
      html += '<div style="display:flex;gap:.6rem;align-items:center;padding:.5rem 0;border-bottom:1px solid #f1f5f9">'
        + img(p)
        + '<div style="flex:1;min-width:0"><div style="font-size:.8rem;line-height:1.3">' + esc(p.name) + '</div><div style="font-size:.75rem;color:#6b7280">£' + (+p.price).toFixed(2) + '</div></div>'
        + '<button data-ssr-wl-add="' + id + '" style="background:#007A48;color:#fff;border:none;border-radius:.6rem;padding:.4rem .6rem;font-size:.7rem;font-weight:700;cursor:pointer">Add</button>'
        + '<button data-ssr-wl-rm="' + id + '" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:.72rem;text-decoration:underline">Remove</button></div>';
    });
    b.innerHTML = html || '<p style="color:#6b7280;text-align:center;padding:2rem 0">Your wishlist is empty</p>';
    f.innerHTML = '<p style="font-size:.72rem;color:#6b7280;text-align:center;margin:0">Your wishlist is stored on this device.</p>';
    Array.prototype.forEach.call(b.querySelectorAll('[data-ssr-wl-rm]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = +btn.getAttribute('data-ssr-wl-rm');
        localStorage.setItem('dp-wishlist', JSON.stringify(wl().filter(function (x) { return x !== id; })));
        refresh();
      });
    });
    Array.prototype.forEach.call(b.querySelectorAll('[data-ssr-wl-add]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = +btn.getAttribute('data-ssr-wl-add'), p = products[id]; if (!p) return;
        var c = cart(); var ex = c.find(function (i) { return i.id === id; });
        if (ex) { ex.qty = (ex.qty || 1) + 1; } else { c.push({ id: id, name: p.name, category: p.category, price: +p.price, currency: 'gbp', image: p.image, qty: 1 }); }
        localStorage.setItem('dp-cart', JSON.stringify(c));
        toast('✓ Added to basket — ' + p.name);
        refresh();
      });
    });
  }
  function render() { if (view === 'wishlist') renderWishlist(); else renderCart(); counters(); }
  function refresh() { counters(); var w = $('ssr-drawer-wrap'); if (w && w.style.display === 'block') render(); }
  window.__dpSSRRefresh = refresh;
  window.addEventListener('storage', function (e) { if (e.key === 'dp-cart' || e.key === 'dp-wishlist') refresh(); });
  function bind() {
    var cb = $('ssr-cart-btn'), wb = $('ssr-wl-btn');
    if (cb) cb.addEventListener('click', function () { open('cart'); });
    if (wb) wb.addEventListener('click', function () { open('wishlist'); });
    counters();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
